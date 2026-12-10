# Accountancy: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Covers NCERT Class 11-12 Accountancy (Financial Accounting I & II, Partnership, Company Accounts & Analysis, Computerised Accounting System / CAS).

1. Notation and units.
   - Currency in `Rs` (`\text{Rs}` in math, `SimText.fmtINR` in scenes) with Indian 2-2-3 comma grouping (`Rs 1,10,850`, `Rs 12,50,000`, `Rs 1,00,00,000`), never Western `1,000,000`. Show negative or deducted items in parentheses, e.g. `(1,25,000)`, in vertical financial statements and Cash Flow Statements.
   - Ratios: liquidity/solvency as `x:1` (`2:1`, `1:1`), activity as `x times`, profitability as `%` (2 decimal places). Schedule III rounding-off threshold: turnover `>= Rs 100 crore` (nearest lakh/million/crore) vs `< Rs 100 crore` (nearest hundred/thousand/lakh).
   - CAS spreadsheet formulas: leading `=`, uppercase functions (`=SUM(...)`, `=IF(...)`, `=VLOOKUP(...)`, `=SLN(...)`, `=DB(...)`, `=PMT(...)`), and `$` for absolute references (`$G$3`).

2. Core terms. Debit (`Dr.`) vs Credit (`Cr.`); Journal (book of original entry) vs Ledger (principal book); Capital vs Revenue expenditure/receipts; Provision (charge against profit for known liability of uncertain amount) vs Reserve (appropriation of profit). Charge against profit (debited to P&L A/c even in loss: e.g. interest on partner's loan, rent to partner) vs Appropriation of profit (debited to P&L Appropriation A/c only out of profit). Fixed Capital (Capital A/c + Current A/c) vs Fluctuating Capital (single Capital A/c). Sacrificing Ratio (`Old - New`, admission) vs Gaining Ratio (`New - Old`, retirement/death). Revaluation A/c (reconstitution) vs Realisation A/c (dissolution).

3. Data conventions.
   - T-Account & Ledger grammar: place `Dr.` at top-left and `Cr.` at top-right of every Account, Cash Book, Trading/P&L, and P&L Appropriation A/c. Prefix debit particulars with `To` and credit particulars with `By`. NEVER put `Dr.`/`Cr.` or `To`/`By` on a Balance Sheet. Columns: Journal `Date | Particulars | L.F. | Debit (Rs) | Credit (Rs)`; Ledger `Date | Particulars | J.F. | Amount (Rs)`. Mark Cash<->Bank contra entries `C` in `L.F.` Close with `Balance c/d` on shorter side, double-underlined equal totals, and `Balance b/d` on opposite side next period.
   - Schedule III (Companies Act, 2013) vertical format: columns `Particulars | Note No. | Current Year (Rs) | Previous Year (Rs)`. Balance Sheet order: `I. Equity and Liabilities` (Shareholders' Funds, Share Application Money Pending Allotment, Non-Current Liabilities, Current Liabilities) = `II. Assets` (Non-Current Assets, Current Assets), using the 12-month / operating-cycle current test. Statement of P&L: `I. Revenue from Operations + II. Other Income = III. Total Revenue - IV. Expenses = V. PBT - Tax = PAT`.
   - Indian Partnership Act, 1932 silent-deed defaults: equal profit-sharing ratio, `0%` interest on capital (IOC), `0%` interest on drawings (IOD), no partner salary or commission, and `6% p.a.` interest on partner's loan (charge against profit, never appropriation). Revaluation gain/loss and accumulated reserves split in Old Ratio; Dissolution follows the Section 48 payment waterfall.
   - Cash Flow Statement (AS-3 Indirect Method): strict 3-bucket order `(A) Operating` (`NPBT -> + non-cash/non-op expenses -> - non-op incomes -> Operating Profit before WC -> - inc CA / + dec CA / + inc CL / - dec CL -> - Tax paid`) + `(B) Investing` + `(C) Financing` = Net Increase/(Decrease) in Cash & Cash Equivalents; add Opening = Closing. Contrast financial vs non-financial enterprise rules for interest and dividend.
   - GST & Depreciation: Intra-state supply splits into `CGST + SGST`; Inter-state supply levies `IGST`. Input GST is an asset set off against Output GST liability. Separate Direct-to-Asset A/c vs Provision for Depreciation A/c routes; SLM `(Cost - Scrap) / Life` vs WDV `R = [1 - (s/c)^(1/n)] * 100` (WDV never reaches zero).

4. Misconceptions (each worth a predict slide or a distractor).
   - Putting `Dr.`/`Cr.` or `To`/`By` on a Balance Sheet (it is a statement of position, not a ledger account).
   - Treating partner's loan interest (`6% p.a.`) as an appropriation in P&L Appropriation A/c instead of a charge in P&L A/c, or allowing IOC/salary when the partnership deed is silent.
   - Using Gaining Ratio on admission or Sacrificing Ratio on retirement, or splitting Revaluation profit in New Ratio instead of Old Ratio.
   - Charging `CGST + SGST` on an inter-state sale (must be `IGST`) or expensing Input GST instead of setting it off against Output GST.
   - Inverting working-capital signs in AS-3 Indirect Cash Flow (an increase in Current Assets is a cash outflow, shown in parentheses).
   - Misplacing Bank Overdraft, Calls-in-Arrears, or Proposed Dividend under Schedule III heads, or omitting `$` absolute locks when copying CAS formulas.
   - Showing WDV book value reaching zero, or mixing Direct-to-Asset and Provision-for-Depreciation balances.

5. Figures.
   - Journals, T-accounts, Cash Books, Partner Capital, `A = L + C`, Schedule III BS/P&L, BRS: `briefs/stage3/dom.md`, `briefs/stage3/table.md`.
   - Ratio gauges (`2:1`/`1:1` benchmarks), Goodwill/Pro-rata/IOC worked steps (`docs/numericals.md`), Voucher and Debit/Credit Note forms: `briefs/stage3/dom.md`.
   - Accounting cycle, GST routing, Section 48 waterfall, Share Capital/Account-Code trees: `Component: FlowBoard` (`briefs/stage3/boards.md`, `SimTreeSvg`).
   - CAS spreadsheet formulas & schedules: `briefs/stage3/dom.md`, `briefs/stage3/table.md`; omit static Excel UI screenshots.
   - SLM vs WDV depreciation curves and CAS charts: `Component: Chart` or `Component: FuncPlot` (`briefs/stage3/chart.md`, `funcplot.md`).

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Pass Journal entries, post to T-accounts, or complete Schedule III / Revaluation / Realisation / AS-3 Cash Flow rows: `comprehension-set@1` (table recipe, 8.1).
   - Compute Goodwill, Sacrificing/Gaining ratio, IOC/IOD, Pro-rata forfeiture & Capital Reserve, Financial Ratios, SLM/WDV depreciation, or BRS balance: `numeric-value@1` (state unit/Rs and sign convention in stem) with slip feedback.
   - Classify Schedule III Major Head & Sub-Head, Cash Flow A/B/C activity, `CGST+SGST` vs `IGST`, or CAS spreadsheet formula error (`#REF!`, `#NAME?`, missing `$`): `mcq-single@2` or `match-categorize@1`.
   - Distinguish accounting concepts (Provision vs Reserve, Fixed vs Fluctuating Capital, Operating vs Financing cash flow): `semantic-descriptive@1` (rubric: basis of distinction + exact accounting treatment).

7. Sources and ethics. Cite Indian statutory frameworks accurately: Companies Act 2013 (Schedule III), Indian Partnership Act 1932 (Sec. 13, Sec. 48), Accounting Standards (AS-3 Revised, AS-26), CGST/IGST Acts 2017. Note: Bills of Exchange and DBMS chapters are absent in the rationalised 23-chapter NCERT Accountancy syllabus. Never use real company CINs, PANs, GSTINs, bank account numbers, MICR codes, or real individuals' financial statements; use clearly fictional Indian business names and specimen-only cheque/pay-in-slip templates.

8. Glossary. double entry, journal, ledger, contra entry, trial balance, bank reconciliation statement, depreciation, SLM, WDV, provision, reserve, CGST, SGST, IGST, partnership deed, P&L appropriation, sacrificing ratio, gaining ratio, goodwill, revaluation account, realisation account, Schedule III, authorised capital, calls in arrears, forfeiture, debenture, current ratio, debt-equity ratio, operating cycle, cash flow statement (AS-3), absolute cell reference.
