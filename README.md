# HSA Expense Tracker

A sample-data full-stack project by **Venkata Lakshmi Kothapalli** — Full Stack Developer (United States). Contact: vlakshmik1106@gmail.com

> Sample/fake data only. Illustrative tool — **not tax, medical, or financial advice**. The annual limit and eligibility categories are a simplified sample ruleset, not IRS guidance. No real insurer, customer, or proprietary data.

## What it does
Tracks Health Savings Account (HSA) expenses from submission to reimbursement, so the balance you see is the balance you can actually use:
- **Eligibility categories** — Medical, Dental, Vision, Prescription, and Mental Health are eligible in the sample ruleset; Cosmetic, General Wellness, and Gym are flagged ineligible with a text warning.
- **Receipt warnings** — expenses without a receipt are flagged (documentation matters before reimbursing), and the summary counts them.
- **Reimbursement state machine** — `pending → approved → reimbursed`, or `pending → denied` with a required reason. No backwards moves, no reimbursing before approval, and ineligible or over-balance expenses cannot be approved at all.
- **Honest balance math (integer cents)** — balance, approved-awaiting-payment total, **available after approved**, pending-eligible total, and whether the balance would cover all pending eligible expenses.
- **Contribution room** — year-to-date contributions vs a sample annual limit, with room remaining and percent used.
- **Filters/search/sort** — by status, category, provider/note search; sort by date or amount. Category and status totals in the summary.

Sample numbers: balance $2,850.00, approved awaiting $268.75, available after approved $2,581.25, pending eligible $907.50 (the $60 gym expense is excluded), contribution room $1,900.00 (56% of the sample limit used), 2 expenses missing receipts.

## Tech stack (actual stack only)
React.js, TypeScript, JavaScript, HTML5, CSS3, Node.js REST API, WCAG accessibility (labelled controls, `aria-live` summary/messages, warnings as text not colour alone), Jest/React Testing Library/Playwright-ready structure with zero-install Node tests included. MySQL/SQL Server are the natural persistence step (in-memory sample data here, stated honestly).

## Architecture / flowchart
```mermaid
flowchart LR
  A[Add expense<br/>provider · amount · receipt] --> B[Eligibility checks<br/>category · receipt · balance]
  B --> C[Approve / deny<br/>deny needs a reason]
  C --> D[Reimburse<br/>approved only]
  D --> E[Summary<br/>balance · contribution room]
```
Diagram image: [`docs/architecture.svg`](docs/architecture.svg)

## API
| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/summary` | Balance, available-after-approved, pending eligible, contribution room, status/category totals |
| GET | `/api/expenses?status=pending&category=Dental&q=clinic&sort=amount-desc` | Filtered/searched/sorted expenses with warnings |
| GET | `/api/expenses/:id` | One analyzed expense |
| POST | `/api/expenses` | Add expense (400 with field errors on invalid input; starts `pending`) |
| POST | `/api/expenses/:id/transition` | Body `{"action":"approve"}` / `{"action":"reimburse"}` / `{"action":"deny","reason":"…"}` (400 on illegal transition, 404 on unknown id) |

## Run it (zero install)
```bash
node server/server.js   # http://localhost:3023
npm test                # 14 Node tests
```
The React/TypeScript source is in `src/`; `public/index.html` is a zero-install demo over the same API.

## Honest limits
In-memory sample data (resets on restart), simplified eligibility rules (real HSA eligibility depends on current tax rules and the specific expense), a sample contribution limit rather than a current IRS figure, no receipt file storage, no bank/custodian integration, and no tax-document generation.
