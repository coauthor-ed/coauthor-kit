# Economics: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Covers NCERT Class 10-12 Economics (Understanding Economic Development, Indian Economic Development, Statistics for Economics, Macroeconomics, Microeconomics).

1. Notation and units.
   - Currency in `Rs` (`\text{Rs}` in math, `SimText.fmtINR` in scenes) with Indian 2-2-3 grouping (`1,00,000` = 1 lakh; `1,00,00,000` = 1 crore; `Rs in 100 crores`); keep USD or PPP USD only for international tables (World Bank, HDI, BoP).
   - Marshallian micro axes: Price (`P`/`p`) on Y-axis, Quantity (`Q`/`q`) on X-axis for Demand, Supply, Cost (`SMC`, `SAC`, `AVC`, `AFC`, `LRAC`, `LRMC`), and Revenue (`AR`, `MR`), even when written `q = d(p)`. Good 1 (`x_1`) on X, Good 2 (`x_2`) on Y for Budget Line (`p_1 x_1 + p_2 x_2 = M`, slope `-p_1/p_2`) and convex indifference curves (ICs); Labour (`L`) on X, Capital (`K`) on Y for isoquants; Output (`q`) on X for `TP`, `TC`, `TVC`, `TFC`, `TR`.
   - Macro axes: Keynesian Cross puts Income/Output (`Y`) on X and `AD`/`C`/`I` on Y with a 45-degree (`Y = AD`) reference line; speculative money demand puts `r` on Y and `M_d^S` on X (horizontal liquidity trap at `r_min`); FX market puts `e` (`Rs per USD`) on Y and USD quantity on X. Index numbers use base `= 100`; Pearson `r` is unitless (`-1 <= r <= 1`).

2. Core terms. Change in quantity demanded (movement along curve due to own price) vs change in demand (shift of curve due to other determinants). Stock (point in time: wealth, capital, money supply) vs flow (per period: income, investment, GDP). Final vs intermediate goods; factor income vs transfer payment (excluded from NI). Depreciation/appreciation (flexible FX) vs devaluation/revaluation (fixed FX): rising `e` (`Rs/USD`) means Rupee depreciation or devaluation. Autonomous ("above the line") vs accommodating ("below the line") BoP items. Revenue vs Capital receipts and expenditure. Formal vs informal credit; disguised vs seasonal unemployment.

3. Data conventions.
   - Micro geometry: geometric elasticity `e_D = lower segment / upper segment` (`DA/DB`); market demand/supply = horizontal summation; profit = shaded rectangle `(p - AC) * q_0`; shut-down point at `min AVC` (short run) and `min LRAC` (long run).
   - Macro & RBI identities: `C = C_bar + cY`, `MPC = c`, `MPS = s = 1 - c`; multipliers `1/(1-c)` (closed), `1/(1-c(1-t))` (proportional tax), `1/(1-c+m)` (open), balanced-budget `= 1`. RBI money supply `M1`..`M4`, money multiplier `1/CRR`, tools `CRR`, `SLR`, Repo, Reverse Repo, Bank Rate, OMO.
   - National Income, Fiscal & BoP bridges: `GVA_FC + Net Production Taxes = GVA_BP`, `+ Net Product Taxes = GVA_MP`; `GDP_MP -> GNP_MP (+NFIA) -> NNP_MP (-Dep) -> NI/NNP_FC (-NIT) -> PI -> PDI`. `Revenue Deficit = Rev Exp - Rev Rec`; `Fiscal Deficit = Total Exp - (Rev Rec + Non-debt Cap Rec)`; `Primary Deficit = Fiscal Deficit - Net Interest`. BoP identity: `Current + Capital + Official Reserves + Errors = 0`.
   - Statistics: inclusive-to-exclusive continuity adjustment (`+/- half-gap`); unequal-width histograms plot frequency density (`f / width`) so area is proportional to frequency; graphical mode via cross-diagonals in modal bar; graphical median via intersection of "less than" and "more than" ogives (`L + ((N/2 - cf)/f)*h`); step-deviation `X_bar = A + (sum(f*d')/sum(f))*c`, `sigma = c * sqrt(sum(f*d'^2)/sum(f) - (sum(f*d')/sum(f))^2)`; Spearman `r_s = 1 - 6*sum(D^2)/(n^3 - n)` (tie term `sum(m^3 - m)/12`); Laspeyres (`q_0`) vs Paasche (`q_1`), `CPI = sum(W*R)/sum(W)`, purchasing power `= 100/CPI`. Note: Lorenz curve is omitted in rationalised NCERT Class 11 Statistics.

4. Misconceptions (each worth a predict slide or a distractor).
   - Putting Price on X-axis and Quantity on Y-axis, or summing individual demand curves vertically instead of horizontally.
   - Reading a higher `e` (`Rs per USD`) as Rupee appreciation (higher `Rs` per dollar is Rupee depreciation).
   - Including transfer payments (pensions, scholarships) or intermediate goods in National Income, or equating `GDP_MP` with National Income (`NNP_FC`).
   - Subtracting debt-creating capital receipts when computing Fiscal Deficit (only non-debt capital receipts are subtracted).
   - Reading equilibrium `Y` off the `AD` curve without intersecting the 45-degree `Y = AD` line, or thinking a higher `MPC` lowers the multiplier.
   - Plotting raw frequency instead of frequency density on an unequal-width histogram, or equating a high Pearson `r` with causation.
   - Treating `P = MC` alone as sufficient for positive profit without checking `P >= AVC` (shut-down) and `P` vs `AC`.

5. Figures.
   - Data schedules, worked formula steppers, NI/Budget/BoP ledgers: `briefs/stage3/dom.md`, `briefs/stage3/table.md`.
   - Circular flows, credit/investment multiplier rounds, institutional chains, data trees: `briefs/stage3/boards.md` (`FlowBoard`; Phase 4 planned: circular flow & multiplier rounds extension, `SimTreeSvg`).
   - Classification sorters, random vs convenience sampling benches, indicator dashboards: `briefs/stage3/dom.md`, `briefs/stage3/chance.md`, `briefs/stage3/numberline.md`.
   - Grouped/stacked bars, pie charts, density histograms, dual ogives, scatter clouds: `Component: Chart` or `Component: FuncPlot` (`briefs/stage3/chart.md`, `funcplot.md`).
   - Micro & macro curves (Supply-Demand shifts, ceilings/floors, cost & macro schedules): `briefs/stage3/chart.md`, `briefs/stage3/svg.md`.
   - Colonial India trade/railway or regional outline maps: `briefs/stage3/geo.md` (Survey of India layer only for India). Omit decorative photos, collages, cartoons, and economist portraits.

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Compute NI aggregates, multipliers, deficits, elasticity, mean/SD/correlation, or index numbers: `numeric-value@1` (state `Rs crore`/unit/rounding in stem) or `comprehension-set@1` with worked schedule.
   - Predict or read curve shifts, price ceilings/floors, Keynesian Cross gaps, density histograms, or dual ogives: `mcq-single@2` or `comprehension-set@1` with a `simulation` or `image`.
   - Classify items (final vs intermediate, revenue vs capital, autonomous vs accommodating, economic sectors, formal vs informal credit): `match-categorize@1`.
   - Explain policy or market mechanisms (RBI open market ops, paradox of thrift, consumer redressal): `semantic-descriptive@1` (rubric: mechanism, direction of change, condition/caveat).

7. Sources and ethics. Real macroeconomic, demographic, and survey figures must cite agency, year, report, and table: Census of India, NSSO/NSO (PLFS), RBI Handbook of Statistics, Union Budget / Economic Survey, MoSPI/CSO, World Bank WDI, UNDP HDR. Never use real household, farmer, or borrower names or identifying village details in illustrative credit or employment cases; use clearly fictional Indian names and round numbers. Quality certification marks (ISI, Agmark, Hallmark, +F) and cheque specimens appear only as simplified educational schematics, never real bank logos or live account numbers.

8. Glossary. opportunity cost, PPF, utility, indifference curve, budget line, marginal rate of substitution, elasticity of demand, marginal cost, shut-down point, price ceiling, price floor, GDP, NNP at factor cost, NFIA, CRR, SLR, repo rate, money multiplier, MPC, Keynesian cross, revenue deficit, fiscal deficit, primary deficit, balance of payments, depreciation, devaluation, frequency density, ogive, Laspeyres index, CPI.
