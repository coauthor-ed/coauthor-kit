# Computer Science: the subject card

Briefs quote this card when the prompt names it. Adds to the kit; a profile card or hard rule wins over it. Covers NCERT Class 11-12 Computer Science (CS) and Informatics Practices (IP).

1. Notation and units.
   - Python 3.x (33 keywords, 4-space indentation, `>>>` REPL prompt vs `.py` script) and monospace backticks for code/SQL; write pseudocode keywords in ALL CAPS (`INPUT`, `COMPUTE`, `PRINT`, `INCREMENT`, `IF/ELSE`, `WHILE`).
   - Number bases written explicitly as `(1011)_2`, `(75)_8`, `(C0F1)_16`, or Python literals `0b`, `0o`, `0x`.
   - NCERT unit convention: binary `1024` for BOTH storage (`1 KB = 1024 B`, `1 MB = 1024 KB`, `1 GB = 1024 MB`) AND data transfer rate (`1 Kbps = 1024 bps`, `1 Mbps = 1024 Kbps`), vs SI `1000` for frequency bandwidth (`1 KHz = 1000 Hz`, `1 MHz = 1000 KHz`). Strictly distinguish `bps`/`Mbps` (bits per second) from `Bps`/`MBps` (bytes per second). Ergonomics (NCERT): `19-24 inch` viewing distance, `30 deg` downward gaze, `23-28 inch` seat/desk height, `90 deg` back/knee/elbow angles.

2. Core terms. Mutable (`list`, `dict`, `set`) vs immutable (`int`, `float`, `str`, `tuple`, `bool`); identity (`is`, compares `id()`) vs value equality (`==`). Compiler vs interpreter; syntax error vs runtime exception vs logical error; text file vs binary file (`pickle`). Stack (LIFO: `append()`/`pop()`, single `TOP`) vs Queue (FIFO: `append()`/`pop(0)`, `FRONT = 0`, `REAR = len - 1`) vs Deque. Relation (table), tuple (row), attribute (column), degree (number of attributes), cardinality (number of tuples), domain; Candidate Key, Primary Key (unique + `NOT NULL`), Alternate Key, Foreign Key. DDL (`CREATE`, `ALTER`, `DROP`) vs DML (`INSERT`, `UPDATE`, `DELETE`) vs DQL (`SELECT`); `WHERE` (filters rows before grouping) vs `HAVING` (filters groups after `GROUP BY`). Circuit vs packet switching; hub (broadcast) vs switch (MAC unicast) vs router (IP forwarding) vs gateway (protocol translation); HTTP vs HTTPS.

3. Data conventions.
   - Python 3 indexing & slicing: forward `0..n-1` and negative `-n..-1`; `s[start:stop:step]` is `start`-inclusive, `stop`-exclusive, clamps silently on overshoot, `[::-1]` reverses. `input()` always returns `str`; `/` float division vs `//` floor division vs `%` mod vs `**` power. Search reports 1-based position `index + 1`; binary search `mid = (first + last) // 2` (sorted input only); hashing `h(x) = x % size` with empty slot `None`.
   - NumPy & Pandas (IP): standard imports `np`, `pd`, `plt`; `axis=0` collapses rows (per column) vs `axis=1` collapses columns (per row); `@` matrix product vs `*` element-wise. Critical slicing rule: positional slicing (`list`, NumPy, `iloc`) excludes `stop`, whereas Pandas label slicing (`s['a':'c']`, `df.loc[r1:r2]`) INCLUDES the end label. Series binary ops align on label union (missing -> `NaN` unless `fill_value`). `pivot()` rejects duplicate `(index, col)` pairs; `pivot_table()` aggregates (`aggfunc='mean'`).
   - MySQL dialect: case-insensitive keywords, `;` terminator, `->` continuation; `CHAR(n)` fixed space-padded (`<= 255`) vs `VARCHAR(n)` variable (`<= 65535`); `DATE` formatted `'YYYY-MM-DD'`. `NULL != 0` and `NULL != ''` (arithmetic/comparison with `NULL` yields `NULL`; test ONLY with `IS NULL` / `IS NOT NULL`). `BETWEEN` is inclusive; `LIKE` uses `%` (0+ chars) and `_` (1 char). `COUNT(*)` counts all rows; `COUNT(col)` skips `NULL`. `MID(s, pos, n)` / `SUBSTR()` and `INSTR(s, sub)` are 1-based. `UNION`/`INTERSECT`/`MINUS` require equal degree and compatible domains; `NATURAL JOIN` drops the duplicate column.
   - NCERT flowchart shapes & boolean ops: rounded box/oval = Start/Stop, rectangle = Process, diamond = Decision (Yes/No or True/False), parallelogram = Input/Output, arrows = flow. Rationalised NCERT CS/IP has no logic-gate circuit diagrams; use Python `and`/`or`/`not` (`True`/`False`) and SQL `AND`/`OR`/`NOT`.

4. Misconceptions (each worth a predict slide or a distractor).
   - Treating Python `s[1:4]` as including index 4, OR treating Pandas `df.loc['a':'c']` as excluding `'c'` (opposite inclusivity rules).
   - Writing `col = NULL` or treating `NULL` as `0` in MySQL, or assuming `COUNT(col)` equals `COUNT(*)` when `NULL` values exist.
   - Using 0-based indexing in MySQL `MID()`/`INSTR()`, or forgetting `input()` returns `str` (`"2" + "3" == "23"`).
   - Confusing `is` (same object `id()`) with `==` (equal value), or mutating an aliased list (`b = a`) expecting an independent copy.
   - Putting aggregate functions (`SUM`, `COUNT`) in `WHERE` instead of `HAVING`, or swapping degree (columns) and cardinality (rows).
   - Mixing up `Mbps` (bits) with `MBps` (bytes), or using `1000` instead of NCERT's `1024` for `KB`/`Kbps` (or `1024` instead of `1000` for `KHz`).
   - Using `pop()` instead of `pop(0)` to dequeue, or applying Binary Search to an unsorted list.

5. Figures.
   - Python 3 REPL/script stepper, `id()` heap arrows, call-stack/exception unwind, file `seek`/`tell`: tag `Component: CodeTrace` (`briefs/stage3/code.md`).
   - Indexed slice tape `[a:b:c]`, Stack/Queue/Deque, sort/search/hash steppers, 2D NumPy grids: tag `Component: DataStruct` (`briefs/stage3/datastruct.md`).
   - SQL clause pipeline (`FROM->WHERE->GROUP BY->HAVING->SELECT->ORDER BY`), NULL semantics, Pandas `.loc`/`.iloc`/NaN alignment: tag `Component: DataTable` (`briefs/stage3/datatable.md`; `Component: Venn` for SQL set ops).
   - NCERT flowcharts & pseudocode dry-runs: `Component: FlowBoard` (`briefs/stage3/boards.md`, `flowchart` layout).
   - Network topologies (Star/Bus/Ring/Tree/Mesh, BFS rerouting, SPOF), hub/switch/firewall trace: tag `Component: Network` (`briefs/stage3/network.md`).
   - Base-2/8/10/16 ladders, ASCII/ISCII/Unicode, Von Neumann CPU-bus-memory & IaaS/PaaS/SaaS stacks: `(Phase 4 planned: SimNumberSys, SimArch)`.
   - Matplotlib & descriptive stats plots (`hist`, `box`, `scatter`, `pie`, `bar`/`barh`): `briefs/stage3/chart.md`, `briefs/stage3/numberline.md` `(Phase 4 planned: SimFuncPlotSvg)`. Replace IDLE/MySQL screenshots procedurally; omit decorative hardware/robot photos.

6. Questions (`docs/question-bank-generation.md` 3.4, 8.1).
   - Trace exact output of Python 3 snippets, slices, scope/recursion, exceptions, or Pandas `.loc`/alignment: `comprehension-set@1` or `mcq-single@2` with slip-based distractors (off-by-one, `NaN`, alias mutation).
   - Write or evaluate MySQL queries (`SELECT`, `GROUP BY`/`HAVING`, `JOIN`, `MID`/`INSTR`, `IS NULL`): `comprehension-set@1` (table recipe, 8.1) or `semantic-descriptive@1` (rubric: clause order, predicate, `NULL` rule).
   - Trace Stack/Queue states, sorting passes, binary search steps, base conversions, or bit-rate/mesh-cable counts: `numeric-value@1` or `comprehension-set@1`.
   - Classify topologies, protocols, malware, DDL/DML, IPR/CC licences, or IT Act offences: `match-categorize@1`.

7. Sources and ethics. Cite Indian cyber-law accurately: Information Technology Act, 2000 (amended 2008), licensed Certifying Authorities (Sec. 24) for digital signatures, Cyber Appellate Tribunal, and police cyber cells. Teach IPR (Copyright automatic, Patent 20-year exclusivity, Trademark brand), FOSS/GNU GPL, 6 Creative Commons licences (`BY`, `SA`, `ND`, `NC`), plagiarism, digital footprints, and safe e-waste disposal. Never use real personal data, credentials, live host IPs, or real phishing domains; use RFC-reserved placeholders (`example.com`, `192.0.2.x`) and synthetic school/library database tables.

8. Glossary. algorithm, flowchart, pseudocode, token, mutable, immutable, slicing, exception, pickle, stack, queue, deque, binary search, hashing, relation, degree, cardinality, primary key, foreign key, NULL, DDL, DML, natural join, Series, DataFrame, loc, iloc, NaN, topology, packet switching, DNS, HTTP, HTTPS, firewall, FOSS, Creative Commons, phishing, IT Act 2000.
