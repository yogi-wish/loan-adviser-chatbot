/**
 * chatbot.js — Main Chatbot Logic & LLM Integration
 * ==================================================
 * Handles:
 *  - User profile state management (simulated auth/session)
 *  - Message rendering
 *  - LLM API calls via the llm-wrapper endpoint
 *  - Pre-processing: extract structured data (amount, tenure, purpose)
 *  - Post-processing: inject EMI calculations into AI responses
 */

// ── Config ──────────────────────────────────────────────────────────────────
const LLM_ENDPOINT = "https://llm-wrapper-741152993481.asia-south1.run.app/llm/query";
const API_TOKEN    = "lw_osqttJDVDn7-_mFMKkRLvwig3ULRvLLp6d4mTd6Ta_4";

// Simulated user session (in production: JWT / server-side session)
const SESSION = {
  userId: "user_" + Math.random().toString(36).slice(2, 9),
  createdAt: new Date().toISOString()
};

// ── State ────────────────────────────────────────────────────────────────────
let userProfile = {
  income: null,
  employmentType: null,
  existingEMI: 0,
  creditScore: null
};

let conversationHistory = [];  // [{role, content}]
let lastCalculations    = [];  // Store last computed EMI details for download

// ── Profile Management ───────────────────────────────────────────────────────
function saveProfile() {
  userProfile.income         = Number(document.getElementById('income').value)        || null;
  userProfile.employmentType = document.getElementById('employment').value            || null;
  userProfile.existingEMI    = Number(document.getElementById('existing_emi').value)  || 0;
  userProfile.creditScore    = document.getElementById('credit_score').value          || null;

  document.getElementById('profile-saved').classList.remove('hidden');
  setTimeout(() => document.getElementById('profile-saved').classList.add('hidden'), 2500);
}

// ── Message Rendering ────────────────────────────────────────────────────────
function appendMessage(role, htmlContent) {
  const container = document.getElementById('chat-messages');
  const div       = document.createElement('div');
  div.className   = `message ${role === 'user' ? 'user-message' : 'bot-message'}`;
  div.innerHTML   = `
    <div class="avatar ${role === 'user' ? 'user-avatar' : 'bot-avatar'}">${role === 'user' ? '👤' : '🤖'}</div>
    <div class="bubble">${htmlContent}</div>`;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
}

function setTyping(show) {
  document.getElementById('typing-indicator').classList.toggle('hidden', !show);
  document.getElementById('send-btn').disabled    = show;
  document.getElementById('user-input').disabled  = show;
  const container = document.getElementById('chat-messages');
  container.scrollTop = container.scrollHeight;
}

// ── Input Parsing ────────────────────────────────────────────────────────────
function parseUserIntent(text) {
  const lower = text.toLowerCase();

  // Extract amount — supports 1L, 2.5L, 50k, 1,00,000
  const amountRegex = /(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)\s*(?:l(?:akh)?|lac|k|thousand)?/gi;
  let amount = null;
  let m;
  while ((m = amountRegex.exec(lower)) !== null) {
    let val = parseFloat(m[1].replace(/,/g, ''));
    const suffix = lower.slice(m.index + m[0].length, m.index + m[0].length + 5);
    if (/l(?:akh|ac)?/.test(m[0]) || /l(?:akh|ac)?/.test(suffix)) val *= 100000;
    else if (/k|thousand/.test(m[0]) || /k|thousand/.test(suffix)) val *= 1000;
    if (val >= 1000) { amount = val; break; }
  }

  // Extract tenure
  const tenureMatch = lower.match(/(\d+)\s*(?:month|months|mo\b|yr|year|years)/i);
  let tenure = null;
  if (tenureMatch) {
    tenure = parseInt(tenureMatch[1]);
    if (/yr|year/.test(tenureMatch[0])) tenure *= 12;
  }

  // Detect purpose keywords
  const purposeKeywords = {
    home:     ['home', 'house', 'property', 'flat', 'apartment', 'lap'],
    medical:  ['medical', 'hospital', 'health', 'surgery', 'treatment'],
    business: ['business', 'sme', 'working capital', 'startup', 'enterprise', 'msme'],
    vehicle:  ['car', 'bike', 'vehicle', 'auto'],
    education:['education', 'college', 'school', 'study', 'course'],
    purchase: ['buy', 'purchase', 'shop', 'bnpl', 'product', 'gadget'],
    wedding:  ['wedding', 'marriage', 'shaadi'],
    topup:    ['top up', 'top-up', 'topup', 'existing loan'],
    salary:   ['salary advance', 'advance salary', 'emergency', 'urgent cash']
  };
  let purpose = 'general';
  for (const [key, words] of Object.entries(purposeKeywords)) {
    if (words.some(w => lower.includes(w))) { purpose = key; break; }
  }

  // Detect comparison intent
  const isComparison = /compar|vs\b|versus|difference|better|which|tenure|options/i.test(lower);
  const isEligibility = /eligible|eligibility|qualify|can i get|do i qualify/i.test(lower);

  return { amount, tenure, purpose, isComparison, isEligibility };
}

// ── EMI Context Builder ──────────────────────────────────────────────────────
function buildCalculationContext(intent) {
  if (!intent.amount) return { html: '', text: '' };

  const amount   = intent.amount;
  const creditScore = userProfile.creditScore || 'fair';
  const recommendations = getRecommendations(userProfile, amount, intent.tenure, intent.purpose);
  const eligible = recommendations.filter(r => r.eligible);
  const top3     = eligible.slice(0, 3);

  if (top3.length === 0) {
    return {
      html: `<p style="color:#dc2626">⚠️ Based on your profile, no standard products match this request. Consider a lower amount or update your profile.</p>`,
      text: 'No eligible products found for this combination.'
    };
  }

  let html = '';
  let text = 'Here are the pre-calculated loan options:\n';
  lastCalculations = [];

  for (const rec of top3) {
    const tenure   = intent.tenure || Math.round((rec.product.minTenureMonths + rec.product.maxTenureMonths) / 2);
    const clampedTenure = Math.max(rec.product.minTenureMonths, Math.min(rec.product.maxTenureMonths, tenure));
    const calc     = calculateEMI(amount, rec.rate, clampedTenure);
    const fee      = calculateProcessingFee(amount, rec.product.processingFee);
    html += formatEMICard(calc, rec.product.name, fee);

    const entry = { product: rec.product.name, ...calc, processingFee: fee, rate: rec.rate };
    lastCalculations.push(entry);

    text += `\n${rec.product.name}: EMI ${formatINR(calc.emi)}/month, Total repayment ${formatINR(calc.totalPayment)}, Rate ${rec.rate}% p.a., Tenure ${clampedTenure} months.`;
    if (rec.maxEligibleAmount) text += ` Max eligible: ${formatINR(rec.maxEligibleAmount)}.`;
  }

  if (intent.isComparison && intent.amount && top3.length > 0) {
    const bestProduct = top3[0];
    const tenureOptions = [12, 24, 36, 48, 60].filter(t =>
      t >= bestProduct.product.minTenureMonths && t <= bestProduct.product.maxTenureMonths
    );
    if (tenureOptions.length >= 2) {
      const comparisons = comparetenures(amount, bestProduct.rate, tenureOptions);
      html += `<div class="loan-card"><h4>${bestProduct.product.name} — Tenure Comparison</h4>`;
      html += `<div class="detail-row" style="font-weight:600"><span>Tenure</span><span>EMI</span><span>Total Interest</span></div>`;
      comparisons.forEach(c => {
        html += `<div class="detail-row"><span>${c.tenure}m</span><span>${formatINR(c.emi)}</span><span>${formatINR(c.totalInterest)}</span></div>`;
      });
      html += `</div>`;
      text += `\n\nTenure comparison for ${bestProduct.product.name} on ${formatINR(amount)}:\n`;
      comparisons.forEach(c => {
        text += `${c.tenure} months → EMI: ${formatINR(c.emi)}, Total Interest: ${formatINR(c.totalInterest)}\n`;
      });
    }
  }

  return { html, text };
}

// ── System Prompt ────────────────────────────────────────────────────────────
function buildSystemPrompt() {
  const profileStr = userProfile.income
    ? `Monthly Income: ₹${userProfile.income}, Employment: ${userProfile.employmentType || 'unknown'}, Existing EMI: ₹${userProfile.existingEMI || 0}, Credit Score: ${userProfile.creditScore || 'not provided'}`
    : 'Profile not filled yet.';

  return `You are an AI Loan Advisor for a fintech lending platform in India.
Your job: help users understand loan products, compare options, and make informed borrowing decisions.

User Profile: ${profileStr}

Available Products: Personal Loan, Salary Advance, BNPL, SME Loan, Top-Up Loan, Secured Loan (LAP).

Rules:
1. Always be helpful, clear, and concise. Use simple language.
2. All numeric data (EMIs, rates, amounts) will be provided to you in the user message as pre-calculated context — use that data in your response, do NOT invent numbers.
3. Explain trade-offs clearly: shorter tenure = higher EMI but less total interest; longer tenure = lower EMI but more total interest.
4. ALWAYS include a disclaimer that final approval depends on underwriting and verification.
5. NEVER guarantee loan approval.
6. If the user asks about eligibility criteria you are not sure about, say so.
7. Keep responses focused. Use bullet points for comparisons.
8. If income or profile is missing, politely ask for it before recommending.
9. Mention FOIR (debt-to-income ratio) when relevant.
10. Be empathetic and avoid jargon.`;
}

// ── LLM API Call ─────────────────────────────────────────────────────────────
async function callLLM(userMessage) {
  const intent   = parseUserIntent(userMessage);
  const calcCtx  = buildCalculationContext(intent);

  // Enrich message with pre-calculated data so LLM doesn't hallucinate numbers
  const enrichedMessage = calcCtx.text
    ? `${userMessage}\n\n[PRE-CALCULATED DATA — use this in your response]:\n${calcCtx.text}`
    : userMessage;

  // Build conversation history for multi-turn
  conversationHistory.push({ role: 'user', content: enrichedMessage });

  const payload = {
    prompt: enrichedMessage,
    metadata: {
      userId:    SESSION.userId,
      sessionId: SESSION.createdAt,
      client:    'ai-loan-advisor-chatbot'
    }
  };

  const response = await fetch(LLM_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${API_TOKEN}`
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  let text = '';
  if (Array.isArray(data.content)) {
    text = data.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
  } else if (typeof data.content === 'string') {
    text = data.content;
  } else if (data.response) {
    text = data.response;
  } else {
    text = JSON.stringify(data);
  }

  conversationHistory.push({ role: 'assistant', content: text });
  return { text, calcHtml: calcCtx.html };
}

// ── Main Send Flow ───────────────────────────────────────────────────────────
async function sendMessage() {
  const input = document.getElementById('user-input');
  const msg   = input.value.trim();
  if (!msg) return;

  input.value = '';
  input.style.height = 'auto';

  appendMessage('user', escapeHtml(msg));
  setTyping(true);

  try {
    const { text, calcHtml } = await callLLM(msg);

    // Render calc cards first, then LLM text
    let botHtml = '';
    if (calcHtml) botHtml += calcHtml;
    botHtml += `<p>${markdownToHtml(text)}</p>`;
    botHtml += `<p class="disclaimer-inline">⚠️ Indicative only. Final approval subject to underwriting, credit check & verification by the lender.</p>`;

    appendMessage('bot', botHtml);
  } catch (err) {
    appendMessage('bot', `<p style="color:#dc2626">Sorry, something went wrong: ${escapeHtml(err.message)}. Please try again.</p>`);
    console.error(err);
  } finally {
    setTyping(false);
  }
}

function sendQuick(text) {
  document.getElementById('user-input').value = text;
  sendMessage();
}

function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function clearChat() {
  conversationHistory = [];
  lastCalculations    = [];
  const msgs = document.getElementById('chat-messages');
  msgs.innerHTML = '';
  appendMessage('bot', '<p>Chat cleared. How can I help you with your loan today?</p>');
}

// ── Download Summary ─────────────────────────────────────────────────────────
function downloadSummary() {
  if (lastCalculations.length === 0) {
    alert('No loan calculations yet. Ask me about a loan first!');
    return;
  }

  let content = `LOAN RECOMMENDATION SUMMARY\n`;
  content    += `Generated: ${new Date().toLocaleString('en-IN')}\n`;
  content    += `Session ID: ${SESSION.userId}\n`;
  content    += `${'='.repeat(50)}\n\n`;

  if (userProfile.income) {
    content += `USER PROFILE\n`;
    content += `Monthly Income : ₹${userProfile.income.toLocaleString('en-IN')}\n`;
    content += `Employment     : ${userProfile.employmentType || 'Not provided'}\n`;
    content += `Existing EMI   : ₹${(userProfile.existingEMI || 0).toLocaleString('en-IN')}\n`;
    content += `Credit Score   : ${userProfile.creditScore || 'Not provided'}\n\n`;
  }

  content += `LOAN OPTIONS\n${'─'.repeat(50)}\n`;
  for (const c of lastCalculations) {
    content += `\n${c.product}\n`;
    content += `  Principal      : ₹${c.principal.toLocaleString('en-IN')}\n`;
    content += `  Rate           : ${c.rate}% p.a.\n`;
    content += `  Tenure         : ${c.tenureMonths} months\n`;
    content += `  Monthly EMI    : ₹${c.emi.toLocaleString('en-IN')}\n`;
    content += `  Total Interest : ₹${c.totalInterest.toLocaleString('en-IN')}\n`;
    content += `  Total Repayment: ₹${c.totalPayment.toLocaleString('en-IN')}\n`;
    content += `  Processing Fee : ₹${(c.processingFee || 0).toLocaleString('en-IN')}\n`;
  }

  content += `\n${'='.repeat(50)}\n`;
  content += `DISCLAIMER: This summary is indicative only. Final loan terms, approval, and disbursement\n`;
  content += `are subject to the lender's underwriting process, credit assessment, and document verification.\n`;
  content += `Interest rates and fees are approximate and may vary. This is not a loan sanction letter.\n`;

  const blob = new Blob([content], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = `loan-summary-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function markdownToHtml(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/^- (.+)/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');
}
