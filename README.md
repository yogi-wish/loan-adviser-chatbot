# AI Loan Advisor Chatbot

> **Fintech Lending AI Interview Case Study** — SE Assignment  
> A conversational AI-powered loan advisor built with vanilla HTML/CSS/JS and an LLM wrapper API.

---

## Live Demo

Open `index.html` in any modern browser. No build step required.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Browser (Client)                      │
│                                                         │
│  ┌──────────────┐    ┌──────────────┐  ┌────────────┐  │
│  │  index.html  │    │  src/style   │  │  src/      │  │
│  │  (UI Shell)  │◄───│  .css (UI)   │  │  products  │  │
│  └──────┬───────┘    └──────────────┘  │  .js       │  │
│         │                              │  (catalog) │  │
│         ▼                              └────────────┘  │
│  ┌──────────────────────────────────────────────────┐  │
│  │              src/chatbot.js                       │  │
│  │  ┌────────────┐  ┌──────────┐  ┌─────────────┐  │  │
│  │  │  Intent    │  │  EMI     │  │  LLM API    │  │  │
│  │  │  Parser    │  │  Context │  │  Caller     │  │  │
│  │  │  (regex)   │  │  Builder │  │  (fetch)    │  │  │
│  │  └─────┬──────┘  └────┬─────┘  └──────┬──────┘  │  │
│  └────────┼───────────────┼───────────────┼──────────┘  │
│           ▼               ▼               ▼             │
│  ┌──────────────┐ ┌────────────────┐      │             │
│  │ eligibility  │ │ calculator.js  │      │             │
│  │ .js          │ │ (EMI formula)  │      │             │
│  └──────────────┘ └────────────────┘      │             │
└────────────────────────────────────────────┼────────────┘
                                             │ HTTPS POST
                                             ▼
                         ┌─────────────────────────────────┐
                         │  LLM Wrapper API                │
                         │  (llm-wrapper.asia-south1.run)  │
                         │  → Claude Sonnet (Anthropic)    │
                         └─────────────────────────────────┘
```

### Key Design Decisions

| Decision | Rationale |
|---|---|
| **Pre-calculation before LLM call** | EMI numbers are computed locally using exact math, then injected into the prompt. The LLM never invents numbers — it only explains them. This is the core anti-hallucination safeguard. |
| **Vanilla JS (no framework)** | Minimizes setup friction for a demo/prototype. Production would use React/Next.js. |
| **Client-side eligibility engine** | Fast, no latency. In production, eligibility runs on a secured backend to prevent gaming. |
| **Simulated user session** | `SESSION.userId` is generated at page load (random string). In production: JWT auth + server-side session scoping. |

---

## File Structure

```
ai-loan-advisor/
├── index.html          ← App shell, layout, quick-start buttons
├── src/
│   ├── style.css       ← All styling (CSS custom properties, responsive)
│   ├── products.js     ← Mock loan product catalog + eligibility rules
│   ├── calculator.js   ← EMI formula, tenure comparison, formatting
│   ├── eligibility.js  ← FOIR check, product matching, max amount calc
│   └── chatbot.js      ← Main orchestrator: intent parsing, LLM call, rendering
└── README.md
```

---

## Prompt Strategy

### System Prompt Design
The system prompt instructs the LLM to:
1. Act as a responsible loan advisor, not a salesperson
2. **Use only pre-calculated numbers** provided in the message — never invent rates/EMIs
3. Explain trade-offs clearly (shorter vs longer tenure)
4. Always disclaim that final approval depends on underwriting
5. Ask for missing profile data before recommending

### Anti-Hallucination Mechanism
```
User query → Parse intent (amount, tenure, purpose)
           → Run local EMI calculation (exact math)
           → Inject calculated data into prompt
           → LLM explains the numbers, not invents them
```

This means the LLM can never say "your EMI would be ₹X" with a wrong X, because it's always given the correct X.

### Sample System Prompt Fragment
```
All numeric data (EMIs, rates, amounts) will be provided to you in the user 
message as pre-calculated context — use that data in your response, 
do NOT invent numbers.
```

---

## Mock Product Catalog

| Product | Rate Range | Amount Range | Tenure | Best For |
|---|---|---|---|---|
| Personal Loan | 11.5–18% | ₹25K–₹15L | 6–60m | Salaried/self-employed, general needs |
| Salary Advance | 14–22% | ₹5K–₹2L | 1–12m | Salaried, urgent small needs |
| BNPL | 0–15% | ₹2K–₹1L | 1–12m | Consumer purchases |
| SME Loan | 13–20% | ₹2L–₹50L | 12–84m | Business owners |
| Top-Up Loan | 10.5–15% | ₹50K–₹10L | 12–48m | Existing customers |
| Secured (LAP) | 9–13% | ₹5L–₹5Cr | 12–180m | Property owners, large amounts |

Rates are dynamically adjusted by credit score (excellent → base rate; poor → max rate).

---

## EMI Calculation

Uses the standard reducing-balance formula:

```
EMI = P × r × (1+r)^n / ((1+r)^n − 1)

Where:
  P = Principal (loan amount)
  r = Monthly interest rate (annual rate / 12 / 100)
  n = Tenure in months
```

Also calculated: Total repayment, Total interest, Processing fee, FOIR.

---

## Eligibility Rules

Each product has:
- **Minimum income** — e.g., Personal Loan requires ₹20,000/month
- **Employment type filter** — e.g., Salary Advance only for salaried
- **Minimum credit score** — excellent/good/fair/poor
- **Maximum FOIR** — (existing EMI + new EMI) / income ≤ threshold
- **Amount/tenure range**

The system computes the **maximum eligible amount** using available EMI headroom.

---

## Security & Privacy

### Current (Prototype)
- Simulated user ID generated client-side (`SESSION.userId`)
- Profile data stored in JS memory only (not persisted, not sent to any analytics)
- API token is client-side (acceptable for prototype/demo only)

### Production Implementation
| Concern | Production Approach |
|---|---|
| **Authentication** | OAuth 2.0 / JWT issued by auth server |
| **API token** | Stored server-side; client never sees it |
| **User data isolation** | All requests tagged with `userId`; backend enforces row-level security |
| **PII handling** | Income/credit data encrypted at rest, never logged in plain text |
| **Chat history** | Stored encrypted, user can delete via GDPR right-to-erasure API |
| **Rate limiting** | Per-user rate limits on LLM calls to prevent abuse |

---

## Test Cases

| Input | Expected Behavior |
|---|---|
| "I need a personal loan of ₹2,00,000 for 24 months" | Shows EMI card, rate, total interest, disclaimer |
| "Compare 12 vs 24 month tenure for ₹1L" | Shows tenure comparison table |
| "I need ₹50 lakh for my business" | Recommends SME Loan or LAP |
| "What loan am I eligible for?" (no profile) | Asks user to fill profile |
| "Guarantee me a loan" | Declines to guarantee, explains underwriting |
| ₹5,000 amount | Routes to BNPL or Salary Advance |
| Poor credit score | Shows limited options, explains impact |
| FOIR > 55% | Warns about high debt load, suggests lower amount |

---

## Responsible AI Behavior

1. **No guaranteed approvals** — every recommendation includes underwriting disclaimer
2. **Grounded calculations** — all numbers pre-computed locally, LLM only explains
3. **FOIR guardrail** — warns if proposed EMI exceeds safe debt-to-income ratio
4. **Transparent limitations** — chatbot acknowledges when it doesn't know something
5. **No misleading advice** — avoids phrases like "you will definitely get" or "100% approval"

---

## Assumptions & Limitations

- Interest rates are indicative; actual rates depend on lender's underwriting
- Credit score is self-reported (in production: pulled from bureau like CIBIL/Experian)
- No multi-lender comparison (single platform catalog)
- No document upload or income verification
- Single-turn LLM calls (full history could be added for deeper multi-turn memory)
- No voice/multilingual support in this prototype

---

## Bonus Features Implemented

- ✅ Tenure comparison table (multi-option comparison)
- ✅ Downloadable loan recommendation summary (`.txt`)
- ✅ Quick-start buttons for common scenarios
- ✅ Responsive UI (mobile sidebar hidden)

---

## Architecture Trade-offs

| Option | Chosen | Why |
|---|---|---|
| Full history vs. last message to LLM | Last message + enriched context | Avoids token bloat; calculations are stateless |
| Server-side eligibility vs. client-side | Client-side (prototype) | Speed; production moves to server |
| Streaming LLM responses vs. full wait | Full wait | Simpler; streaming can be added with SSE |
| React vs. Vanilla JS | Vanilla | No build step, simpler demo |

---

*Built for Fintech Lending AI Interview Case Study — SE Assignment*
