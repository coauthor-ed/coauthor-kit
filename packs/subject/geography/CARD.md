# Geography: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Covers NCERT Class 10-12 Geography (Contemporary India II, Physical Geography, India Physical Environment, Practical Work, Human Geography, India People & Economy) and Civics (Democratic Politics II).

1. Notation and units.
   - Coordinates in `deg`, `'`, `"` (India mainland `8 deg 4' N - 37 deg 6' N`, Indira Point `6 deg 45' N`, `68 deg 7' E - 97 deg 25' E`; IST `82 deg 30' E`, `GMT+5:30`). Use `km` for distance, `m` for elevation/contours, `cm` or `mm` for rainfall (state which), `deg C` for temperature, `hPa` (`mb`) for pressure, and `persons/km^2` for density.
   - Map scale as Representative Fraction (`R.F. 1:50,000`), statement scale, or graphical bar scale (primary divisions right of `0`, secondary divisions left of `0`); always state vertical exaggeration on 3D/profile diagrams.
   - Koeppen climate codes (ASCII): Group `A` (coldest month `>= 18 deg C`), `B` (potential evaporation `> P`; `S` steppe, `W` desert; `h` low-lat, `k` mid-lat), `C` (`-3 deg C <` coldest `< 18 deg C`), `D` (coldest `<= -3 deg C`), `E` (all months `< 10 deg C`; `ET` tundra, `EF` ice cap); dry season `f` (none), `m` (monsoon), `w` (winter dry), `s` (summer dry); heat `a-d`. Note NCERT prose uses `Cwa` for Ganga plains (omitted in Table 11.2).

2. Core terms. Weather (short-term state) vs Climate (30+ year average); windward (orographic rain) vs leeward (rain-shadow); bhabar (pebble belt) vs tarai (marshy re-emergence) vs bhangar (old alluvium) vs khadar (new alluvium); submerged Western vs emergent Eastern coastal plains. Arithmetic density (`Pop / Area`) vs physiological density (`Pop / Net Cultivated`) vs agricultural density; Main worker (`>= 183 days/yr`) vs Marginal worker (`< 183 days/yr`). "Holding together" Union of States (India) vs "coming together" federation; horizontal power-sharing (Legislature-Executive-Judiciary checks & balances) vs vertical 3-tier federalism; Scheduled Languages (22; Hindi is an official language, never "national language"); Indian secularism (no official religion + principled state intervention).

3. Data conventions.
   - Survey of India boundary mandate (NON-NEGOTIABLE LEGAL RULE): Every map showing India MUST render India ONLY via `GeoMap.drawIndia()` / `SimGeo.loadLayer('india')` backed by `vendor/geo/india-soi.json` (full J&K + Ladakh UTs, Arunachal Pradesh, Andaman & Nicobar, Lakshadweep) with on-screen credit `Boundary of India: Survey of India` (`CREDIT_INDIA`). NEVER draw `countries` from `world-atlas` where India or neighbours show; world views use `land` (no borders). Never hand-draw or re-simplify India's external border. Label historical maps (e.g. India 1947) explicitly as historical.
   - Survey of India toposheet nesting & 6-colour key: `1:10,00,000` (`4 deg x 4 deg`) -> `1:2,50,000` (`1 deg x 1 deg`, `A-P`) -> `1:50,000` (`15' x 15'`, `1-16`, e.g. `63K/12`) -> `1:25,000` (`5' x 7'30"`). Constant contour vertical interval `VI` (`20/50/100 m`), variable horizontal equivalent `HE`. Official SoI 6-colour legend: brown = contours, blue = perennial water, green = forests, yellow = cultivation, red = settlements/metalled roads/grid, black = dry streams/railways/boundaries/labels.
   - Indian physiography & monsoon: N-S `3,214 km` vs E-W `2,933 km`; 6 physiographic divisions (Northern/NE Mountains, Northern Plain, Peninsular Plateau, Indian Desert, Coastal Plains, Islands); water divide Delhi Ridge-Aravalis-Sahyadris (`77%` Bay of Bengal / `23%` Arabian Sea); July ITCZ shift (~`25 deg N`), SW monsoon onset ~`1 June` Kerala (Arabian Sea & Bay of Bengal branches), retreating NE monsoon Oct-Nov (Coromandel coast rain).
   - Census of India 2011 & agriculture: India density `382 persons/km^2`; decadal growth `((p_2 - p_1)/p_1) * 100`; Child Sex Ratio = girls aged 0-6 per 1,000 boys (`919` in 2011); Census urban criteria (statutory town OR `>= 5,000` pop, `>= 75%` male main workers in non-agri, `>= 400/km^2`); Cropping Intensity `= (GCA / NSA) * 100`; seasons Kharif (Jun-Sep), Rabi (Oct-Mar), Zaid (Apr-Jun).
   - Civics constitutional structure: 3-tier federalism (Union, State, 1992 Local: Gram Sabha -> Gram Panchayat -> Panchayat Samiti -> Zilla Parishad; Municipalities); 3 Legislative Lists (Union, State, Concurrent where Union prevails on conflict; Residuary powers with Union); EC party thresholds: State (`>= 6%` Assembly votes + `>= 2` seats), National (`>= 6%` in 4 states + `>= 4` Lok Sabha seats).

4. Misconceptions (each worth a predict slide or a distractor).
   - Assuming India's N-S and E-W distances are equal because both span ~`30 deg` (longitudes converge poleward: `3,214 km` N-S vs `2,933 km` E-W).
   - Reading closer contour lines as gentler slope (smaller `HE` for constant `VI` means steeper slope), or placing bar-scale secondary divisions right of `0`.
   - Placing Coromandel coast peak rainfall in June-July instead of retreating NE monsoon (Oct-Nov), or ignoring ITCZ shift and Coriolis deflection.
   - Calling Hindi India's "national language" (it is an official language; 22 Scheduled Languages) or assigning Residuary powers to State governments.
   - Reading Mercator polar landmasses as true area, or assuming S-waves pass through the liquid outer core (S-wave shadow `> 105 deg`; P-wave shadow `105-145 deg`).
   - Treating any settlement of `>= 5,000` people as urban without checking the `>= 75%` male non-agri workforce and `>= 400/km^2` density rules, or confusing Child Sex Ratio (0-6) with overall sex ratio.

5. Figures.
   - India & world thematic maps (choropleth, dot-density, isolines, routes, projections/Tissot/time-zone): `briefs/stage3/geo.md` (`GeoMap`, `SimProjection`, `GeoMapSvg` + `vendor/geo/india-soi.json`).
   - 3D Earth interior, plate tectonics, river valleys, strata cutaways: `briefs/stage3/geo.md` (`GeoScene`, `GeoTerrain`, `GeoMap.drawStrataBlock`).
   - Lapse rate/orographic rain shadow, PGF-Coriolis geostrophic wind, ITCZ, axial tilt/tides, Koeppen classifier: tag `Component: AtmoOcean` (`briefs/stage3/atmo.md`).
   - Topographic contours, draggable A-B cross-sections (VI/HE gradient), steep scarp vs gentle dip slope: tag `Component: Topo` (`briefs/stage3/topo.md`).
   - Remote sensing RGB/FCC band mixer + NDVI, whiskbroom/pushbroom scanner, GIS layer stack: tag `Component: RemoteSensing` (`briefs/stage3/remote-sensing.md`).
   - Climographs, DTM curves, population pyramids, census tables: `Component: Chart` or `Component: Table` (`briefs/stage3/chart.md`, `table.md`).
   - Federalism, Legislative Lists, value chains, civics/farm scenes, timelines: `briefs/stage3/boards.md` (`FlowBoard`, `Timeline`, `AllocBoard`), `briefs/stage3/people.md`, `briefs/stage3/canvas.md` (`SimCivic`, `SimFarm`).

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Map location, basin/physiographic ID, or longitude-time calculation (`4 min per deg`, IST `82.5 deg E`): `mcq-single@2`, `numeric-value@1`, or `comprehension-set@1` with SoI-compliant `simulation`/`image`.
   - Read a climograph, DTM stage, population pyramid, or contour profile (landform ID, gradient `VI/HE`, R.F. conversion): `comprehension-set@1` or `numeric-value@1`.
   - Classify Union/State/Concurrent Lists, soil/drainage/rock types, Kharif/Rabi/Zaid crops, or Koeppen codes: `match-categorize@1`.
   - Explain physical mechanisms (monsoon reversal, seismic shadow zones) or constitutional design (3-tier federalism, secularism): `semantic-descriptive@1` (rubric: mechanism or constitutional rule, Indian example, effect).

7. Sources and ethics. Legal map compliance: Criminal Law (Amendment) Act 1990 s.2 requires Survey of India borders on every map of India (`docs/copyright-and-sourcing.md` Maps); never use third-party India map images without explicit SoI conformity. Symbol and emblem guardrails: NEVER add national flags, the State Emblem of India (Lion Capital), or political party symbols to `SimIcons.js` or generic procedural scenes; depict civic institutions with neutral icons and discuss symbols in prose. Cite Census of India 2011, IMD, Survey of India, Election Commission of India, and MoEFCC with year and report. Omit copyrighted editorial cartoons, news clippings, and decorative photos; render civic mechanics procedurally.

8. Glossary. Survey of India, R.F. scale, contour interval (VI), horizontal equivalent (HE), ITCZ, Coriolis force, Koeppen classification, bhabar, tarai, bhangar, khadar, water divide, seismic shadow zone, Demographic Transition Model, population density, child sex ratio, cropping intensity, Kharif, Rabi, Zaid, remote sensing, GIS, FCC, federalism, Union List, State List, Concurrent List, Residuary powers, Scheduled Languages, secularism, Gram Sabha.
