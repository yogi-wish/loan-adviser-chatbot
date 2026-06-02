/**
 * products.js — Mock Loan Product Catalog & Eligibility Rules
 * ============================================================
 * Simulates a real lending product database.
 * In production this would come from a secured backend API.
 */

const LOAN_PRODUCTS = [
  {
    id: "personal_loan",
    name: "Personal Loan",
    description: "Unsecured loan for any personal need — travel, medical, wedding, home renovation, etc.",
    minAmount: 25000,
    maxAmount: 1500000,
    minTenureMonths: 6,
    maxTenureMonths: 60,
    baseRate: 11.5,       // % per annum (best rate)
    maxRate: 18.0,
    processingFee: 1.5,   // % of loan amount
    eligibility: {
      minIncome: 20000,
      employmentTypes: ["salaried", "self_employed"],
      minCreditScore: "fair",
      maxFOIR: 0.55        // Fixed Obligation to Income Ratio
    },
    features: ["No collateral", "Quick disbursal (1-3 days)", "Flexible tenure"]
  },
  {
    id: "salary_advance",
    name: "Salary Advance",
    description: "Short-term loan against your next salary — ideal for small emergencies.",
    minAmount: 5000,
    maxAmount: 200000,
    minTenureMonths: 1,
    maxTenureMonths: 12,
    baseRate: 14.0,
    maxRate: 22.0,
    processingFee: 2.0,
    eligibility: {
      minIncome: 15000,
      employmentTypes: ["salaried"],
      minCreditScore: "fair",
      maxFOIR: 0.60
    },
    features: ["Same-day disbursal", "Upto 3x monthly salary", "Minimal documentation"]
  },
  {
    id: "bnpl",
    name: "Buy Now Pay Later (BNPL)",
    description: "Zero-cost or low-cost EMI for purchases at partner merchants.",
    minAmount: 2000,
    maxAmount: 100000,
    minTenureMonths: 1,
    maxTenureMonths: 12,
    baseRate: 0,
    maxRate: 15.0,
    processingFee: 0,
    eligibility: {
      minIncome: 10000,
      employmentTypes: ["salaried", "self_employed", "freelancer"],
      minCreditScore: "fair",
      maxFOIR: 0.65
    },
    features: ["0% EMI at select merchants", "Instant approval", "No collateral"]
  },
  {
    id: "sme_loan",
    name: "SME / Business Loan",
    description: "Working capital or growth financing for small and medium enterprises.",
    minAmount: 200000,
    maxAmount: 5000000,
    minTenureMonths: 12,
    maxTenureMonths: 84,
    baseRate: 13.0,
    maxRate: 20.0,
    processingFee: 2.0,
    eligibility: {
      minIncome: 50000,
      employmentTypes: ["business_owner", "self_employed"],
      minCreditScore: "fair",
      maxFOIR: 0.60,
      minBusinessVintage: 12  // months
    },
    features: ["Collateral optional upto ₹50L", "Overdraft facility available", "Tax benefit on interest"]
  },
  {
    id: "topup_loan",
    name: "Top-Up Loan",
    description: "Additional financing on an existing loan — for existing customers with good repayment history.",
    minAmount: 50000,
    maxAmount: 1000000,
    minTenureMonths: 12,
    maxTenureMonths: 48,
    baseRate: 10.5,
    maxRate: 15.0,
    processingFee: 1.0,
    eligibility: {
      minIncome: 25000,
      employmentTypes: ["salaried", "self_employed", "business_owner"],
      minCreditScore: "good",
      maxFOIR: 0.50,
      requiresExistingLoan: true
    },
    features: ["Lower rate than fresh loan", "No fresh documentation", "Fast processing"]
  },
  {
    id: "secured_loan",
    name: "Secured Loan (LAP)",
    description: "Loan Against Property — higher amount at lower rates using residential/commercial property as collateral.",
    minAmount: 500000,
    maxAmount: 50000000,
    minTenureMonths: 12,
    maxTenureMonths: 180,
    baseRate: 9.0,
    maxRate: 13.0,
    processingFee: 1.0,
    eligibility: {
      minIncome: 30000,
      employmentTypes: ["salaried", "self_employed", "business_owner"],
      minCreditScore: "fair",
      maxFOIR: 0.65,
      requiresCollateral: true
    },
    features: ["Highest loan amounts", "Lowest rates", "Long tenure upto 15 years", "Upto 70% LTV"]
  }
];

/**
 * Credit score rank mapping (higher = better)
 */
const CREDIT_SCORE_RANK = {
  excellent: 4,
  good: 3,
  fair: 2,
  poor: 1
};

/**
 * Get interest rate for a product based on credit score
 */
function getProductRate(product, creditScore) {
  const rank = CREDIT_SCORE_RANK[creditScore] || 2;
  const range = product.maxRate - product.baseRate;
  // Linear interpolation: excellent=base, poor=max
  const factor = (4 - rank) / 3;
  return +(product.baseRate + range * factor).toFixed(2);
}

// Expose globally
window.LOAN_PRODUCTS = LOAN_PRODUCTS;
window.CREDIT_SCORE_RANK = CREDIT_SCORE_RANK;
window.getProductRate = getProductRate;
