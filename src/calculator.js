/**
 * calculator.js — EMI & Loan Cost Calculations
 * ==============================================
 * Standard reducing-balance EMI formula:
 *   EMI = P * r * (1+r)^n / ((1+r)^n - 1)
 * where r = monthly rate, n = tenure in months
 */

/**
 * Calculate EMI for a loan
 * @param {number} principal  - Loan amount in ₹
 * @param {number} annualRate - Annual interest rate (%)
 * @param {number} tenureMonths - Tenure in months
 * @returns {object} EMI details
 */
function calculateEMI(principal, annualRate, tenureMonths) {
  if (annualRate === 0) {
    const emi = Math.ceil(principal / tenureMonths);
    return {
      emi,
      totalPayment: emi * tenureMonths,
      totalInterest: 0,
      principal,
      annualRate,
      tenureMonths
    };
  }

  const r = annualRate / 12 / 100;            // monthly rate
  const n = tenureMonths;
  const emi = Math.ceil(principal * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1));
  const totalPayment = emi * n;
  const totalInterest = totalPayment - principal;

  return {
    emi,
    totalPayment,
    totalInterest,
    principal,
    annualRate,
    tenureMonths
  };
}

/**
 * Calculate processing fee
 * @param {number} principal
 * @param {number} feePercent
 */
function calculateProcessingFee(principal, feePercent) {
  return Math.round(principal * feePercent / 100);
}

/**
 * Generate a comparison across tenure options
 * @param {number} principal
 * @param {number} annualRate
 * @param {number[]} tenureOptions - Array of tenure months to compare
 */
function comparetenures(principal, annualRate, tenureOptions) {
  return tenureOptions.map(t => {
    const calc = calculateEMI(principal, annualRate, t);
    return {
      tenure: t,
      ...calc
    };
  });
}

/**
 * Format number as Indian Rupee string
 */
function formatINR(n) {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

/**
 * Format a complete EMI breakdown as HTML
 */
function formatEMICard(calc, productName, processingFee) {
  const interestPercent = ((calc.totalInterest / calc.principal) * 100).toFixed(1);
  return `
    <div class="loan-card">
      <h4>${productName} — ${calc.tenureMonths}-Month Plan</h4>
      <div class="detail-row"><span class="detail-label">Loan Amount</span><span class="detail-value">${formatINR(calc.principal)}</span></div>
      <div class="detail-row"><span class="detail-label">Interest Rate</span><span class="detail-value">${calc.annualRate}% p.a.</span></div>
      <div class="detail-row"><span class="detail-label">Monthly EMI</span><span class="detail-value" style="color:#2563eb;font-size:1.05rem">${formatINR(calc.emi)}</span></div>
      <div class="detail-row"><span class="detail-label">Total Interest</span><span class="detail-value" style="color:#d97706">${formatINR(calc.totalInterest)} (${interestPercent}%)</span></div>
      <div class="detail-row"><span class="detail-label">Total Repayment</span><span class="detail-value">${formatINR(calc.totalPayment)}</span></div>
      ${processingFee ? `<div class="detail-row"><span class="detail-label">Processing Fee</span><span class="detail-value">${formatINR(processingFee)}</span></div>` : ''}
    </div>`;
}

// Expose globally
window.calculateEMI = calculateEMI;
window.calculateProcessingFee = calculateProcessingFee;
window.comparetenures = comparetenures;
window.formatINR = formatINR;
window.formatEMICard = formatEMICard;
