# Business Studies: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Covers NCERT Class 11-12 Business Studies (Foundations of Business, Principles & Functions of Management, Business Finance & Marketing).

1. Notation and units.
   - Currency in `Rs` (`\text{Rs}` in math, `SimText.fmtINR` in scenes) with Indian grouping (`lakh = 10^5`, `crore = 10^7`).
   - Financial metrics: EBIT-EPS tables assume `Rs 10` face-value equity shares unless stated otherwise; express RoI, Cost of Debt, tax rate, CSR spend, and GST slabs in `%`; express `EPS` in `Rs per share`, `NWC = CA - CL`, and `ICR = EBIT / Interest`.
   - Management diagram notation: Fayol's Scalar Chain (`A-B-F` / `A-L-P`) with horizontal Gang Plank (`E <-> O`) and delegation flow (`Authority: downward`, `Responsibility & Accountability: upward`).

2. Core terms. Efficiency (doing the task right, minimum cost) vs Effectiveness (doing the right task, achieving goals on time). Delegation (manager to immediate subordinate, compulsory) vs Decentralisation (systematic dispersal across all levels, policy choice); accountability can never be delegated. Functional structure (grouped by function) vs Divisional structure (grouped by product line/region). Recruitment (positive: attract applicants) vs Selection (negative: screen and reject). Selling (product-centred volume) vs Marketing (customer-centred satisfaction). Brand vs Brand Name vs Brand Mark vs Trademark (legally registered). Trading on Equity (favourable leverage only when `RoI > Cost of Debt`).

3. Data conventions (Indian statutory thresholds & management frameworks).
   - Companies Act, 2013: Private co. `2-200` members (`>= 2` directors); Public co. `>= 7` members (`>= 3` directors, max `15`); Partnership max `50` partners (Sec. 464 / Partnership Act 1932); Cooperative `>= 10` adults; Government co. `>= 51%` paid-up share capital (Sec. 2(45)); CSR (Clause 135): turnover `>= Rs 1,000 crore`, net worth `>= Rs 500 crore`, or net profit `>= Rs 5 crore` -> spend `>= 2%` of 3-yr avg net profit in India (Schedule VII). MOA Tables A-E; AOA Tables F-J; ROC issues CIN.
   - SEBI & RBI: Public issue requires SEBI approval and `90%` minimum subscription (refund within `8` days if unmet). Commercial Paper: `Rs 5 lakh+`, maturity `7 days to 1 year`. Payment rails: NEFT, RTGS, IMPS, UPI. Demonetisation: `8 Nov 2016` (`Rs 500`, `Rs 1,000` notes).
   - Consumer Protection Act (CPA), 2019 (replaces 1986 Act; CCPA regulator; 6 consumer rights): 3-tier pecuniary jurisdiction by value of goods/services paid as consideration: District Commission `<= Rs 50 lakh`, State Commission `Rs 50 lakh - Rs 2 crore`, National Commission `> Rs 2 crore`. Appeals: District->State `45 days`, State->National `30 days`, National->Supreme Court `30 days`; `5-day` mediation window.
   - MSMED Act, 2006 (composite investment and turnover slabs): Micro `<= Rs 1 crore` / `<= Rs 5 crore`; Small `<= Rs 10 crore` / `<= Rs 50 crore`; Medium `<= Rs 50 crore` / `<= Rs 250 crore`.
   - GST: destination-based; intra-state `CGST + SGST`, inter-state `IGST`; slabs `5%`, `12%`, `18%`, `28%` (exports/SEZ zero-rated); Input Tax Credit (ITC) eliminates cascading; GST Council: FM chair, `50%` quorum, States `2/3` + Centre `1/3`, `75%` majority.
   - Classical management: Fayol's Scalar Chain + Gang Plank `E <-> O` (restricted to same-level emergency contact) and Unity of Command (`1` boss) vs Taylor's Functional Foremanship (`8` bosses: 4 planning + 4 production clerks issuing orders to `1` workman) and Differential Piece Wage (e.g. `Rs 40` below vs `Rs 50`/unit at/above standard). Maslow's 5 tiers strictly bottom-to-top: Physiological -> Safety/Security -> Affiliation/Belonging -> Esteem -> Self-Actualisation (a satisfied need ceases to motivate).

4. Misconceptions (each worth a predict slide or a distractor).
   - Quoting repealed 1986 CPA thresholds (`Rs 20 lakh / Rs 1 crore`) or basing jurisdiction on compensation claimed instead of consideration paid under CPA 2019 (`<= Rs 50 lakh`, `Rs 50 lakh - Rs 2 crore`, `> Rs 2 crore`).
   - Assuming adding debt always boosts EPS (Trading on Equity turns unfavourable whenever `RoI < Cost of Debt`), or financing fixed assets from short-term sources.
   - Confusing Fayol's Unity of Command (`1` boss) with Taylor's Functional Foremanship (`8` bosses), or treating Gang Plank `E <-> O` as routine skipping of superiors.
   - Thinking delegation transfers accountability away from the manager, or ordering Maslow's hierarchy top-down.
   - Confusing MOA (external charter) with AOA (internal rules), or routing an exact `Rs 50 lakh` claim to State instead of District Commission (`<= Rs 50 lakh`).
   - Confusing advertising (paid, impersonal) with publicity (unpaid, non-sponsored) or personal selling.

5. Figures.
   - Process funnels, management/communication cycles, company formation, export/import chains, org charts (Functional/Divisional, Gang Plank): `Component: FlowBoard` (`briefs/stage3/boards.md`, `SimTreeSvg`).
   - EBIT-EPS scenarios, MSME/CSR/CPA threshold routers, GST-ITC calculators: `briefs/stage3/dom.md`, `briefs/stage3/table.md`.
   - Distribution channels (0/1/2/3-level) and warehouse/port logistics: `briefs/stage3/boards.md`, `briefs/stage3/canvas.md` (`SimCivic` warehouse/port extension).
   - Break-even intersection, price bands, profit split: `Component: FuncPlot` (`briefs/stage3/funcplot.md`) or `Component: Chart`.
   - 5 formal (Wheel/Chain/etc.) and grapevine communication topologies: tag `Component: Network` (`briefs/stage3/network.md`).

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Case-study identification (name the Fayol principle, business-environment dimension, management function, communication barrier, or consumer right + quote clue): `comprehension-set@1` or `mcq-single@2` using original short Indian business vignettes.
   - Compute EBIT-EPS across financing plans, NWC, CSR 2% spend, differential piece wage, or route a CPA 2019 / MSME case: `numeric-value@1` or `comprehension-set@1` (table recipe, 8.1).
   - Classify forms of organisation, sources of finance, marketing mix 4Ps, or internal vs external recruitment: `match-categorize@1`.
   - Evaluate managerial choices (debt vs equity, functional vs divisional, formal vs informal org): `semantic-descriptive@1` (rubric: concept named, rationale, business consequence).

7. Sources and ethics. Cite Indian statutes by exact name and year: Companies Act 2013, Indian Partnership Act 1932, SEBI Act 1992, MSMED Act 2006, Consumer Protection Act 2019, CGST/IGST Acts 2017, RBI regulations. Legal and logo rules: NEVER use real brand logos, registered trademarks, real advertisements, newspaper clippings, stock product photos, theorist portraits, or government/state emblems. Standardised Indian quality marks (ISI, AGMARK, BIS Hallmark, FPO, Eco-mark, FSSAI) and 3-layer packaging appear strictly as simplified educational mockups for consumer-awareness matching, never as trademark reproductions or endorsements. Use fictional Indian firm names in all vignettes.

8. Glossary. efficiency, effectiveness, scalar chain, gang plank, functional foremanship, unity of command, business environment, demonetisation, delegation, decentralisation, functional structure, divisional structure, Maslow hierarchy, grapevine, management by exception, critical point control, trading on equity, working capital, MOA, AOA, minimum subscription, marketing mix, branding, packaging, labelling, MSME, Input Tax Credit, CCPA, District Commission, CSR.
