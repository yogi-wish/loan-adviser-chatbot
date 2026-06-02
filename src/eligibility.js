/**
 * eligibility.js — Loan Eligibility & Recommendation Engine
 * ===========================================================
 * Determines which products a user qualifies for, and why.
 * Also computes maximum eligible loan amount.
 */

/**
 * Calculate FOIR (Fixed Obligation to Income Ratio)
 * FOIR = (existing EMI + proposed EMI) / monthly income
 */
function calculateFOIR(income, existingEMI, proposedEMI) {
  if (!income || income === 0) return 1;
  return (existingEMI + proposedEMI) / income;
}

/**
 * Check eligibility of a user profile against a product
 * @param {object} profile - { income, employmentType, existingEMI, creditScore }
 * @param {object} product - from LOAN_PRODUCTS
 * @param {number} requestedAmount
 * @param {number} requestedTenure - months
 * @returns {object} { eligible: bool, reason: string, adjustedAmount: number|null }
 */
function checkEligibility(profile, product, requestedAmount, requestedTenure) {
  const reasons = [];
  let eligible = true;

  const income         = Number(profile.income)       || 0;
  const existingEMI    = Number(profile.existingEMI)  || 0;
  const creditScore    = profile.creditScore          || 'fair';
  const employmentType = profile.employmentType       || '';

  // 1. Employment type
  if (employmentType && !product.eligibility.employmentTypes.includes(employmentType)) {
    eligible = false;
    reasons.push(`This product is not available for ${employmentType.replace('_', ' ')} individuals`);
  }

  // 2. Minimum income
  if (income && income < product.eligibility.minIncome) {
    eligible = false;
    reasons.push(`Minimum income required: ${formatINR(product.eligibility.minIncome)}/month`);
  }

  // 3. Credit score
  const userScoreRank    = CREDIT_SCORE_RANK[creditScore]                         || 2;
  const requiredScoreRank = CREDIT_SCORE_RANK[product.eligibility.minCreditScore] || 2;
  if (userScoreRank < requiredScoreRank) {
    eligible = false;
    reasons.push(`Minimum credit score required: ${product.eligibility.minCreditScore} (${creditScore} provided)`);
  }

  // 4. Amount range
  if (requestedAmount && requestedAmount < product.minAmount) {
    eligible = false;
    reasons.push(`Minimum loan amount for this product: ${formatINR(product.minAmount)}`);
  }
  if (requestedAmount && requestedAmount > product.maxAmount) {
    eligible = false;
    reasons.push(`Maximum loan amount for this product: ${formatINR(product.maxAmount)}`);
  }

  // 5. Tenure range
  if (requestedTenure) {
    if (requestedTenure < product.minTenureMonths) {
      eligible = false;
      reasons.push(`Minimum tenure: ${product.minTenureMonths} months`);
    }
    if (requestedTenure > product.maxTenureMonths) {
      eligible = false;
      reasons.push(`Maximum tenure: ${product.maxTenureMonths} months`);
    }
  }

  // 6. FOIR check (if income & amount known)
  let foirWarning = null;
  if (income && requestedAmount && requestedTenure) {
    const rate       = getProductRate(product, creditScore);
    const proposed   = calculateEMI(requestedAmount, rate, requestedTenure).emi;
    const foir       = calculateFOIR(income, existingEMI, proposed);
    if (foir > product.eligibility.maxFOIR) {
      eligible = false;
      reasons.push(`FOIR too high (${(foir * 100).toFixed(0)}% vs max ${(product.eligibility.maxFOIR * 100).toFixed(0)}%) — reduce loan amount or extend tenure`);
    } else if (foir > 0.45) {
      foirWarning = `FOIR at ${(foir * 100).toFixed(0)}% — moderate debt load`;
    }
  }

  // Compute max eligible amount
  let maxEligibleAmount = null;
  if (income && eligible) {
    const availableForEMI = income * product.eligibility.maxFOIR - existingEMI;
    if (availableForEMI > 0) {
      const tenure = requestedTenure || product.maxTenureMonths;
      const rate   = getProductRate(product, creditScore);
      if (rate === 0) {
        maxEligibleAmount = Math.min(availableForEMI * tenure, product.maxAmount);
      } else {
        const r = rate / 12 / 100;
        const n = tenure;
        // P = EMI * ((1+r)^n - 1) / (r * (1+r)^n)
        maxEligibleAmount = Math.min(
          Math.floor(availableForEMI * (Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n))),
          product.maxAmount
        );
      }
      maxEligibleAmount = Math.max(0, maxEligibleAmount);
    }
  }

  return {
    eligible,
    reasons,
    foirWarning,
    maxEligibleAmount
  };
}

/**
 * Get recommended products sorted by suitability
 */
function getRecommendations(profile, requestedAmount, requestedTenure, purpose) {
  const results = [];

  for (const product of LOAN_PRODUCTS) {
    const result = checkEligibility(profile, product, requestedAmount, requestedTenure);
    results.push({
      product,
      ...result,
      rate: getProductRate(product, profile.creditScore || 'fair')
    });
  }

  // Sort: eligible first, then by rate
  results.sort((a, b) => {
    if (a.eligible && !b.eligible) return -1;
    if (!a.eligible && b.eligible) return 1;
    return a.rate - b.rate;
  });

  return results;
}

// Expose globally
window.checkEligibility    = checkEligibility;
window.getRecommendations  = getRecommendations;
window.calculateFOIR       = calculateFOIR;
