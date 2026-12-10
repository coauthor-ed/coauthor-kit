#!/usr/bin/env node
/**
 * Prints the harness-specific orchestration prompt for driving next.mjs's
 * --units output through a live agent session's own native subagent-spawn
 * tool (docs/sprints/wip/staged-generation-orchestration-design.md).
 *
 * This does NOT spawn anything itself - same spirit as next.mjs never
 * spawning a content-generation agent. It just fills in the one recurring
 * template (check state -> dispatch -> verify each report -> loop) with the
 * current bundle's real units[] and the chosen harness's real subagent-spawn
 * tool call, so you paste one block into your live Claude Code/OpenCode/
 * Antigravity session instead of hand-writing it each time.
 *
 * You run this from your own shell (or have your live agent session run it
 * for you) - the PRINTED OUTPUT is what gets pasted into that session, not
 * this script's own stdout consumed by anything automated.
 *
 * Usage:
 *   node orchestrate.mjs --harness antigravity --bundle cells --bank
 *   node orchestrate.mjs --harness claude-code --bundle democracy
 *   node orchestrate.mjs --harness opencode --bundle cells --bank --limit 2
 *   node orchestrate.mjs --harness claude-code --bundle work-energy --concurrency 5 --auto      (a whole module, one live session)
 *   node orchestrate.mjs --harness opencode --bundle work-energy --only build                   (one phase; --only finish in another session)
 *   node orchestrate.mjs --bundle work-energy --status                                          (read-only report)
 *   node orchestrate.mjs --harness claude-code --bundle work-energy --bank --auto               (a whole question bank, one live session)
 *   node orchestrate.mjs --bundle work-energy --bank --status
 *
 * Bank track (--bank): B1 plan -> B2 write (batches, parallel) -> B2-verify (a fresh agent per batch re-solves each
 * question with tools/blind-solve.mjs and fixes keys/values/units; marks in courses/<b>/BANK-VERIFY.md) -> B3 assemble ->
 * B4 spot check (one agent, 20 items; a wrong key reopens its topic for B2-verify) -> B5 close (the operator's script,
 * bank-close.mjs: gates, approve + register with --approve-by, app check, log). Metrics: courses/<b>/build/bank-run.json.
 * B2-verify of written questions runs beside B2; B3 only when every planned question is written, verified and none parked.
 * Park a bank unit by its id: b1:plan, b3:assemble, b4:check, b2:<id>[..<id>|,<id>], b2-verify:<same> (stored per question id).
 *
 * The FIRST line of every dispatch output is ORCH-STATUS: CONTINUE | PHASE-COMPLETE | COMPLETE | STOPPED
 * (docs/sprints/wip/orchestrate-multi-model-and-full-auto-2026-10-08.md, 4.1). The tooling has no model concept.
 */

import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { questionFile, isVerified, readVerifyLedger } from './lib/bankVerify.mjs';
import { writeBankRun } from './lib/bankRun.mjs';
import { readBankNotes } from './lib/bankNotes.mjs';
import {
  resolveBundleId, isCheckout, listBundles, unitsForState, unitsForBankState, setSplitLook, setOnePass, setNoCalibration, setWeb, setInteractive, stickyInteractive, stickyMode, waitingLine, withInteractive, INTERACTIVE_MSG, setReview, setUnitFilter, setBundledDocs, warnStaleBundles, setSceneBatch, setPassBatch, setForceRebuild, setActivePart,
  setParked, sceneStates, lessonsForBundle, bankParkKeys, BANK_KEY_RE, approvedButUnclosedFlag,
} from './next.mjs';
import { partsOf, lessonSlug } from '../sim-test/lib/bundle.mjs';
import { bundleNotes } from './lib/bundleProfile.mjs';
import { readLedger as readLedgerOf, appendEvent as appendEventOf, scratchOf } from './lib/ledger.mjs';
import { begin as txnBegin, commit as txnCommit, abandon as txnAbandon, runChecks, openKeys, overlapping, foldJournal, readJournal, settings as txnSettings, isGone, lastChange, unitDir as txnUnitDir } from './lib/txn.mjs';
import { pauseCheck, writePause, readPause, parseResetTime, resetWords, pauseMessage, quotaReading, limitSignal } from './lib/pause.mjs';
import { recover } from './recover.mjs';

// ---------------------------------------------------------------------------
// arg parsing
// ---------------------------------------------------------------------------

const DEFAULT_SCENES_PER_AGENT = 3;

function parseArgs(argv) {
  const args = {
    bank: false, order: 'breadth', bankBatchSize: 15, concurrency: 10, scenesPerAgent: DEFAULT_SCENES_PER_AGENT,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--repo') args.repo = argv[++i];
    else if (a === '--bundle') args.bundle = argv[++i];
    else if (a === '--harness') args.harness = argv[++i];
    else if (a === '--bank') args.bank = true;
    else if (a === '--bank-batch-size') args.bankBatchSize = Number(argv[++i]);
    else if (a === '--order') args.order = argv[++i];
    else if (a === '--part') args.part = argv[++i];
    else if (a === '--limit') args.limit = Number(argv[++i]);
    else if (a === '--concurrency') args.concurrency = Number(argv[++i]);
    else if (a === '--split-look') args.splitLook = true;
    else if (a === '--no-split-look') args.splitLook = false;
    else if (a === '--one-pass') args.onePass = true;
    else if (a === '--no-calibration-images') args.noCalibrationImages = true;
    else if (a === '--web') args.web = true;
    else if (a === '--interactive') { console.error(INTERACTIVE_MSG); process.exit(2); }
    else if (a === '--interactive-async') args.interactiveAsync = true;
    else if (a === '--review') args.review = argv[++i];
    else if (a === '--revise') args.revise = true;
    else if (a === '--lessons') args.lessons = argv[++i];
    else if (a === '--shard') args.shard = argv[++i];
    else if (a === '--bundled-docs') args.bundledDocs = true;
    else if (a === '--no-bundled-docs') args.bundledDocs = false;
    else if (a === '--one-scene-per-agent') args.scenesPerAgent = 1;
    else if (a === '--sanity-per-agent' || a === '--verify-per-agent' || a === '--look-per-agent') { const v = argv[++i]; const n = v === 'lesson' ? Infinity : Number(v); if (!(n >= 1)) throw new Error(`${a} takes a number >= 1 or "lesson"`); (args.passBatch ||= {})[a.slice(2, a.indexOf('-', 2))] = n; }
    else if (a === '--scenes-per-agent') { const v = argv[++i]; args.scenesPerAgent = v === 'lesson' ? Infinity : Number(v); if (!(args.scenesPerAgent >= 1)) throw new Error('--scenes-per-agent takes a number >= 1, or "lesson"'); }
    else if (a === '--force-rebuild') args.forceRebuild = args.forceRebuild || [];
    else if (a === '--force-scene') (args.forceRebuild = args.forceRebuild || []).push(argv[++i]);
    else if (a === '--only') args.only = argv[++i];
    else if (a === '--auto') args.auto = true;
    else if (a === '--status') args.status = true;
    else if (a === '--event') { args.event = { kind: argv[++i], unit: argv[++i], text: argv[++i] }; }
    else if (a === '--park') { args.park = { scene: argv[++i], reason: argv[++i] }; }
    else if (a === '--unpark') args.unpark = argv[++i];
    else if (a === '--begin') args.begin = argv[++i];
    else if (a === '--claim') args.claim = argv[++i];
    else if (a === '--no-claim') args.noClaim = true;
    else if (a === '--commit') args.commit = argv[++i];
    else if (a === '--no-check') args.noCheck = true;
    else if (a === '--run') args.run = argv[++i];
    else if (a === '--pause') args.pause = argv[++i];
    else if (a === '--reset') args.reset = argv[++i];
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

const HARNESSES = ['antigravity', 'claude-code', 'opencode'];

const HELP = `orchestrate.mjs - harness-specific dispatch prompt for next.mjs --units

  --harness <antigravity|claude-code|opencode>   required for a dispatch (not for --status, --event, --park, --unpark, --commit, --pause)
  --bundle <id>          courses/<id> (default: auto if only one exists)
  --repo <dir>           content-repo-template checkout (default: cwd)
  --bank                 Bank track instead of the lesson track: B1 plan, B2 write (parallel batches), B2-verify (answer
                          check: a fresh agent per batch re-solves each question with tools/blind-solve.mjs, fixes wrong
                          keys/values/units/constants/tables, marks it in courses/<b>/BANK-VERIFY.md; runs beside B2),
                          B3 assemble (only when every planned question is written and verified and none is parked), B4 spot check
                          (one agent). Then B5 is the operator's script: tools/staged-generation/bank-close.mjs --approve-by.
                          A whole bank in one session: --harness claude-code --bundle <b> --bank --auto
                          Several banks at once in Antigravity (/swarm): docs/antigravity-swarm-banks.md
  --bank-batch-size <n>  Stage B2 only, forwarded to unitsForBankState (default: 15)
  --order <breadth|depth> lesson track only, forwarded to unitsForState (default: breadth)
  --part <NN>            multi-part bundle: only that part (default: first part not done)
  --limit <n>            dispatch at most this many units this round, instead of
                          all currently-available ones (use for a cautious first
                          test of a harness/stage combo before trusting it wider)
  --concurrency <n>      size of the rolling pool: subagents alive at once (default 10).
                          A finished unit is replaced at once; the pool never waits for
                          a whole group
  --force-rebuild        Stage 3: also dispatch scenes stuck at "Status: building" (crashed or
                          provider-errored runs); their open steps count as gone at once (rolled back, then offered).
                          Only after YOU have checked no agent is still running. Not carried into the re-run (one-shot).
  --force-scene <s>      same, only for scenes whose "<lesson>/<scene>" contains <s> (repeatable)
  --scenes-per-agent <n|lesson>  Stage 3 build: one subagent builds up to n scenes of the SAME lesson, one after
                          another in its own session (default ${DEFAULT_SCENES_PER_AGENT}). Every scene that imports or subclasses the
                          same helper (or another scene as its helper) is ONE unit, helper owner first, even past n or with
                          n = 1, and even across lessons: a group is never split. n only limits how many unrelated groups
                          of one lesson share a unit. Units start longest first (most scenes, then arcade/game/helper writer).
                          "lesson" = all of a lesson's scenes in one run. Cuts the repeated doc/kit reading;
                          --concurrency then counts agents, not scenes. Carried into the re-run command.
  --sanity-per-agent <n|lesson>, --verify-per-agent <n|lesson>, --look-per-agent <n|lesson>
                          Stage 3 sanity / verify / look: one subagent runs up to n scenes of the SAME lesson (verify: and the
                          same docs family) through that one pass, one scene at a time, each closed before the next. Default 1
                          each (one fresh agent per scene, which keeps the verifier independent of the builder). Look: pairs
                          first (n = 2); the data shows no gain past 2. Carried into the re-run command.
  --one-scene-per-agent  the old behaviour: one fresh subagent per scene (same as --scenes-per-agent 1)
  --split-look           Stage 3, DEFAULT ON (no-op flag): build/verify runs skip the look and end at look-pending; a
                          separate 3-look run (needs a model that can view images) does it.
  --no-split-look        Stage 3: each unit does its own look. Carried into the re-run command.
  --one-pass             Stage 3: one run per scene (stage3-simulation.md) instead of the default 3 passes (build;
                          sanity only if the build's quick check failed; verify), each pass a fresh subagent.
                          Carried into the re-run command. One run = build + verify; with split-look (the default) it ends at
                          look-pending, so --only finish then offers only the 3-look units.
  --lessons <L01-L04|L01,L03>  only units of these lessons. Carried into the re-run.
  --shard <i/n>            a deterministic 1/n slice of the units (disjoint work for two environments). Carried into the re-run.
  --revise                 print a pool block with one Revise: invocation per lesson for the accepted review notes (tools/operator/notes.mjs)
  --interactive            refused (exit 2): interactive runs need a person to answer; use next.mjs --interactive in a live session.
  --interactive-async      allowed: Stage 1b / 2 / 3 build / B1 units carry "Interactive: async" (the agent writes its proposal to courses/<b>/steer/ and stops).
                          A unit whose steer file still waits for an answer is left out (named on stderr). bundle.json "interactiveMode": "async" does the same
                          for its "interactive" stages. Carried into the re-run.
  --web                    add "Web: on" to every invocation (web search allowed; default never). Carried into the re-run.
  --review manual          Stage 3: "Review: manual" on build/sanity runs (no tests run, no shoot, no verify/look; Status review-pending). Carried into the re-run.
  --no-calibration-images  Stage 3 build: leave out the three showcase images (brief item E). Carried into the re-run.
  --no-bundled-docs      turn the default off (each unit reads START-HERE.md and the docs one by one). Carried into the re-run.
  --bundled-docs         (default ON, every stage) each unit reads ONE prebuilt file, briefs/bundles/<name>.md (build it with
                          node tools/staged-generation/build-bundles.mjs) instead of START-HERE.md and the docs
                          its brief names. Units with no bundle keep the START-HERE.md line. Carried into the re-run.

  --only <tags|presets>  keep only those units of the round. Presets: plan (1a,1b), lessons (2), build (3), finish
                          (3-sanity,3-verify,3-look), module (4), all (default); or bare tags (3,3-sanity; bank: b1,b2,b2-verify,b3).
                          Phases do NOT overlap: a later phase called while an earlier one still has units prints
                          ORCH-STATUS: STOPPED (e.g. "build not finished"), except that finish never waits for other
                          scenes' builds: it offers every scene that is ready for a sanity/verify/look pass (bank: b2-verify never
                          waits for b2; it offers every written question). Carried into the re-run command.
  --auto                 full-auto mode for one live session: adds the error-class table, the no-git + transient-error
                          NOTE to every unit, the status-after-each-round rule, and the stateless re-entry hint. A stalled or
                          killed unit is PARKED, never released automatically. Carried into the re-run command.
  --status               read-only report (add --only to narrow): per stage tag and pass the done / in flight / pending /
                          parked counts, the last 10 ledger events, error counts, wall time since the first event.
  --event <kind> <unit> "<text>"   append one line to build/scratch/<bundle>/orchestrate-ledger.ndjson. kind: ok retry limit filter stall
                          check park release. unit: a unit id or <lesson>/<scene>. limit also pauses the run (as --pause).
  --park <lesson>/<scene> "<reason>"   stop offering that scene (written to build/scratch/<bundle>/orchestrate-parked.json); it is listed
                          by --status and at the end. Stage 4 is not offered while scenes are parked.
  --park <bank unit id> "<reason>"     bank track: b1:plan, b3:assemble, b4:check, b2:<id>, b2:<id>..<id>, b2:<id>,<id>, b2-verify:<same>. Stored
                          one key per question id (batches shift as questions get written). B3 is not offered while a question is parked.
  --unpark <lesson>/<scene> | <bank unit id>   offer it again.
  Park also abandons the unit's open step(s): recover (run by every dispatch and by continue) rolls their files back once quiet.

Steps (A2 pause and resume; docs/sprints/wip/a2-pause-resume-design-2026-11-23.md). The lead runs, per unit:
  --claim <B2|B2-verify> --run <r>   run by the SUBAGENT (bank track, P-083): every spawn of a stage gets the same prompt
                          and claims its unit with this: the oldest unit of that stage begun in run <r> and not yet
                          claimed (lock: build/scratch/<bundle>/txn/<unit>/claim.lock; a re-begin clears it). Prints
                          CLAIMED <id> and its Target/Types/Read also, or NO UNIT. --no-claim (dispatch): per-unit prompts.
  --begin <id> [--harness h] [--run r]   right before the spawn: snapshots the unit's write scope (build/scratch/<bundle>/txn/).
                          Prints BEGIN <id> (attempt n). PAUSED <reason> + a plain message, exit 3: launch nothing more.
                          BLOCKED <id>, exit 4: its files overlap a step still open elsewhere; skip it this round.
                          A second --begin of an open unit (the one retry) keeps the first snapshot. Bank or lesson: from the id.
  --commit <id> [--no-check]   after the report: runs the unit's own check(s) and keeps the files of each key that passes.
                          Prints PASS <key> / FAIL <key>: <text>, then COMMITTED <id> or OPEN <id>: n key(s) failed (exit 1).
                          --no-check commits without checks (only a B3 RE-VERIFY report).
  --pause "<reason>" [--reset <time>]   pause the bundle by hand (time: ISO, 18:30, 6pm, "in 2 hours"; default: read from the reason).
  While paused, --begin refuses and a dispatch prints ORCH-STATUS: PAUSED and no units. Never wait for a reset in a session:
  the teacher runs   node tools/staged-generation/continue.mjs [--harness h] [--bundle b] [--bank]
  (clears the pause, runs recover, re-runs the last dispatch of that track from build/scratch/<b>/orchestrate-last-run-<track>.json).
  node tools/staged-generation/recover.mjs --bundle <b> [--check] [--dry-run]   rolls back gone steps (lease over, files quiet),
  releases quiet owned scenes, then five consistency checks (OK / REPAIRED / LEFT ALONE / PROBLEM). Every dispatch runs its
  rollback and release part first and prints what it did above the prompt. Lease settings: courses/<b>/bundle.json
  "resume": {"leaseMin": 60, "quietMin": 15} (env KIT_RESUME_LEASE_MIN / KIT_RESUME_QUIET_MIN override).

The FIRST line of a dispatch output is always one of
  ORCH-STATUS: CONTINUE        <n> units follow
  ORCH-STATUS: PHASE-COMPLETE  <phase> has nothing left (<m> scenes wait for other phases)
  ORCH-STATUS: COMPLETE        <bundle>: done - nothing to dispatch (<p> parked)
  ORCH-STATUS: STOPPED         <reason> + the next action (work still running elsewhere: run continue after a time; error; a phase first)
  ORCH-STATUS: PAUSED          <reason>; resets around <time|unknown>  (then the plain message; no units, no prompt file)
Owned scenes with no live run are released by recover once quiet. The owner's manual override, when sure no agent is alive:
  node tools/staged-generation/release-scenes.mjs --bundle <id> (--all | --lesson L02 | --stub <scene>) [--dry-run] [--yes]

Prints ONE paste-into-your-live-session block (between PROMPT START/END): dispatch (--begin, then spawn one subagent per
unit via that harness's own native tool; each UNITS line is "[<id>] <prompt>", the prompt being next.mjs's one-line
"Read START-HERE.md and follow it. Stage: .." invocation), verify (--commit: each unit's own
check - figures-lint, outline-lint, lesson-check, check-scene, module-check - or validate.mjs
over its write scope), and loop (re-run this script). Each dispatch has a run id (r<yyyymmddhhmmss>-<4 hex>) and saves
its argv to build/scratch/<bundle>/orchestrate-last-run-<lesson|bank>.json (for continue.mjs).
Also written to build/scratch/<bundle>/orchestrate-prompt-<phase>.md (<phase> = all, or the --only preset/tags) and its checks to
orchestrate-checks-<phase>.txt, so two sessions on two phases never overwrite each other.

Never spawns anything itself - same reasoning as next.mjs never spawning a
content-generation agent (see README.md / docs/staged-generation.md). The tooling has no model
concept: you start each session on the harness and model you choose. Reuses
next.mjs's unitsForState/unitsForBankState as-is; this file only knows how to
phrase the dispatch/verify/loop instructions per harness.
`;

// ---------------------------------------------------------------------------
// per-harness tool phrasing
// ---------------------------------------------------------------------------

// Every harness spawns non-blocking; a foreground/blocking spawn holds the turn until ALL
// calls in it return, which is the batch wait we are avoiding. Facts checked 2026-09-29:
//  - Claude Code: background subagents (run_in_background) return at once and their
//    completion arrives as a notification in a later turn; default cap 20 alive
//    (CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS), spawning past it fails and must not be retried at once.
//  - Antigravity: invoke_subagent is non-blocking, results arrive as messages; no documented cap.
//  - OpenCode (checked on OpenCode 2.4.0, 2026-11-23, scripted mock provider): the lead gets a
//    subagent tool (agent, description, prompt; no task tool, no background flag: it is always
//    background). Each call returns at once ("working in the background (sessionID ...)"); each
//    completion arrives as a user message <background-result kind="subagent" ... state="completed">
//    that starts a new lead turn while the other units still run, so the lead can refill (seen:
//    unit A done at 3 s, the lead launched C at 3 s, B ran on to 20 s). opencode run waits for
//    running children before it exits. The 2026-09-29 batch wait was the old blocking task tool.
const SPAWN = {
  'claude-code': {
    tool: 'the Agent tool',
    how: 'subagent_type "general-purpose", description = the target\'s file name, prompt = the unit line (plus the note below), run_in_background: true if your Agent tool has that option (a foreground call blocks the turn until it returns, which recreates the batch wait). Not fork mode: every unit needs a fresh context.',
    wait: 'Each completion arrives as a notification that starts your next turn; after launching, end your turn instead of polling or sleeping. If a spawn fails with "Concurrent subagent limit reached", do not retry it at once: launch it when a running unit completes. These notifications are the only waiting you do: never wait or sleep for a usage-limit reset.',
  },
  opencode: {
    tool: 'the subagent tool',
    how: 'agent "general", description = the target\'s file name, prompt = the unit line (plus the note below); no sessionID (every unit needs a fresh child session) and no model. It always runs in the background: the call returns at once with a sessionID.',
    wait: 'Each completion arrives as a <background-result kind="subagent"> message that starts your next turn; after launching, end your turn instead of polling or sleeping. Never send a follow-up to a unit\'s sessionID. This holds headless too: opencode run keeps the session open while subagents run and delivers each result the same way. Never read OpenCode\'s own database or data folder (~/.local/share/opencode) to check on a unit. These messages are the only waiting you do: never wait or sleep for a usage-limit reset.',
  },
  antigravity: {
    tool: 'invoke_subagent',
    how: 'initial message = the unit line (plus the note below); it returns at once, and send no follow-ups (each unit is a one-shot run).',
    wait: 'Each subagent sends you its result as a message when it finishes; react to those instead of polling. Never wait or sleep for a usage-limit reset.',
  },
};

const LIMIT_NOTE = 'A usage or rate limit (429, "usage limit reached") is not yours to retry: stop at once and report LIMIT: <error text> (the lead decides TRANSIENT or PAUSED).';
const NOTE = (bundleId, auto = false) => `${auto ? `${TRANSIENT_NOTE} ` : ''}${LIMIT_NOTE} Other agents work in parallel: touch only files of your own target(s). Every path is relative to the kit root (your working folder); never write to an absolute path outside it. Never read or hand-edit courses/${bundleId}/GENERATION-LOG.md: write to it only with the log command your brief names (node tools/log.mjs add --bundle ${bundleId} ..., an atomic append, safe in parallel); a Stage 3 pass runs log-stage3.mjs with --no-log and reports LOG TEXT instead. Report exactly what your brief's report step says. A build pass reports one line per scene, BUILD <Scene>: check-quick PASS|FAIL; requests: N; tests file: written (not run); note <path> (N = lines under the note's ## Requests), and nothing else; a sanity pass reports its one line. A pass or run that closes a scene (verify, a one-run scene, a look pass that sets Status) reports the check's PASS line (one per scene if you have several targets), then "LOG TEXT:" and the exact section (heading and Model: line included) your brief would have added, each bullet under 600 characters. No other prose: the detail lives in your design note(s).`;

// ---------------------------------------------------------------------------
// phases (--only), ledger, parking
// ---------------------------------------------------------------------------

const PRESETS = { plan: ['1a', '1b'], lessons: ['2'], build: ['3'], finish: ['3-sanity', '3-verify', '3-look'], module: ['4'] };
const LESSON_TAGS = ['1a', '1b', '2', '3', '3-sanity', '3-verify', '3-look', '4'];
const BANK_TAGS = ['b1', 'b2', 'b2-verify', 'b3', 'b4'];
// Phases do not overlap: a later phase starts only when every earlier one reported PHASE-COMPLETE.
const PHASE_OF = { '1a': 'plan', '1b': 'plan', 2: 'lessons', 3: 'build', '3-sanity': 'finish', '3-verify': 'finish', '3-look': 'finish', 4: 'module', b1: 'b1', b2: 'b2', 'b2-verify': 'b2-verify', b3: 'b3', b4: 'b4' };
const PHASE_RANK = { plan: 0, lessons: 1, build: 2, finish: 3, module: 4, b1: 0, b2: 1, 'b2-verify': 2, b3: 3, b4: 4 };
const tagOf = (u) => String(u.stage);
const phaseOf = (tag) => PHASE_OF[tag];

// null = everything. Presets and bare tags mix: "build", "3,3-sanity", "plan,lessons".
function parseOnly(spec, bank) {
  if (!spec || spec === 'all') return { tags: null, label: 'all' };
  const known = bank ? BANK_TAGS : LESSON_TAGS;
  const tags = new Set();
  for (const part of String(spec).split(',').map((x) => x.trim()).filter(Boolean)) {
    if (PRESETS[part] && !bank) PRESETS[part].forEach((t) => tags.add(t));
    else if (known.includes(part)) tags.add(part);
    else throw new Error(`--only: "${part}" is not ${bank ? 'a bank tag' : 'a preset or tag'}. ${bank ? `Tags: ${BANK_TAGS.join(' ')}` : `Presets: ${Object.keys(PRESETS).join(' ')} (and all). Tags: ${LESSON_TAGS.join(' ')}`}`);
  }
  const single = Object.entries(PRESETS).find(([, v]) => v.length === tags.size && v.every((t) => tags.has(t)));
  return { tags, label: single && !bank ? single[0] : [...tags].join('+') };
}

// Per-bundle (build/scratch/<bundle>/): parallel runs on different bundles must not share a ledger, park list or prompt file.
let SCRATCH_BUNDLE = '_';
const scratchDir = (repoDir) => path.join(repoDir, 'build', 'scratch', SCRATCH_BUNDLE);
const parkedFile = (repoDir) => path.join(scratchDir(repoDir), 'orchestrate-parked.json');
// KINDS: what the lead may type with --event. STEP_KINDS: written by the tools (--begin, --commit, recover, continue, park, bank handouts).
const KINDS = ['ok', 'retry', 'limit', 'filter', 'stall', 'check', 'park', 'release'];
const STEP_KINDS = ['begin', 'ok', 'rollback', 'abandon', 'release', 'limit', 'resume', 'handout', 'done'];
const ERROR_KINDS = ['retry', 'limit', 'filter', 'stall', 'check'];

// The ledger is lib/ledger.mjs's (same file and format as txn, pause and recover write).
const readLedger = (repoDir) => readLedgerOf(repoDir, SCRATCH_BUNDLE);
const appendEvent = (repoDir, ev) => appendEventOf(repoDir, SCRATCH_BUNDLE, ev);
// Bank track: orchestrate writes its own events, so a run has an audit trail even when the live session never calls --event.
// handout = units printed for dispatch (one event per call that hands out new units); done = a handed-out unit whose
// questions are now written (b2) / verified (b2-verify), or whose plan / bank exists (b1 / b3). Not in KINDS: never typed by hand.
const handoutFile = (repoDir) => path.join(scratchDir(repoDir), 'orchestrate-handouts.json');
function bankUnitDone(repoDir, bundleId, h, result) {
  const bdir = path.join(repoDir, 'courses', bundleId);
  if (h.stage === 'b1') return result.stage !== 'b1' && existsSync(path.join(bdir, 'BANK-PLAN.md'));
  if (h.stage === 'b3') return ['b4', 'b5', 'done'].includes(result.stage);
  if (h.stage === 'b4') return result.stage !== 'b4' && result.stage !== 'error';
  if (h.stage === 'b2') return h.keys.length > 0 && h.keys.every((id) => existsSync(questionFile(bdir, id)));
  if (h.stage === 'b2-verify') { const led = readVerifyLedger(bdir); return h.keys.length > 0 && h.keys.every((id) => isVerified(bdir, id, led)); }
  return false;
}
function trackBankUnits(repoDir, bundleId, result, shown, harness) {
  let map = {};
  try { map = JSON.parse(readFileSync(handoutFile(repoDir), 'utf8')); } catch { map = {}; }
  for (const [uid, h] of Object.entries(map)) {
    if (!bankUnitDone(repoDir, bundleId, h, result)) continue;
    appendEvent(repoDir, { kind: 'done', unit: uid, harness, text: `${h.stage} finished${h.keys.length ? ` (${h.keys.length} question(s))` : ''}; seen by orchestrate` });
    delete map[uid];
  }
  const fresh = shown.filter((u) => !map[u.id]);
  for (const u of fresh) map[u.id] = { t: new Date().toISOString(), stage: u.stage, keys: (u.checks || []).map((c) => c.key) };
  if (fresh.length) appendEvent(repoDir, { kind: 'handout', unit: `${fresh.length} unit(s)`, harness, text: fresh.map((u) => u.id).join(' ') });
  mkdirSync(scratchDir(repoDir), { recursive: true });
  writeFileSync(handoutFile(repoDir), `${JSON.stringify(map, null, 1)}\n`);
}

// Bank quality once every question is written and verified: verify's FIXED count (0 across a whole bank = a rubber stamp,
// Q-116) and bank-lint's FAIL/WARN lines. Lines for --status and the COMPLETE output (the --auto final summary quotes them).
function bankQuality(repoDir, bundleId) {
  const bdir = path.join(repoDir, 'courses', bundleId);
  const led = Object.values(readVerifyLedger(bdir));
  const fixed = led.filter((e) => e.result === 'FIXED').length;
  const out = ['BANK QUALITY'];
  // verify coverage: every question file marked at its current hash (P-015: a bank shipped with no verify, another with 38 stale)
  const qd = path.join(bdir, 'questions', 'bank');
  const qids = existsSync(qd) ? readdirSync(qd).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')) : [];
  const ledAll = readVerifyLedger(bdir);
  const cov = qids.filter((id) => isVerified(bdir, id, ledAll)).length;
  out.push(`${cov < qids.length ? 'FAIL ' : ''}verify covers ${cov}/${qids.length}${cov < qids.length ? ` (not verified at the current hash: ${qids.filter((id) => !isVerified(bdir, id, ledAll)).slice(0, 8).join(', ')}${qids.length - cov > 8 ? ', ...' : ''})` : ''}`);
  out.push(led.length >= 10 && fixed === 0
    ? `WARN verify fixed 0 of ${led.length} questions: B2-verify may have rubber-stamped the bank; spot-check 10 files by hand`
    : `verify: fixed ${fixed} of ${led.length} question(s)`);
  // the bank-lint of this kit (beside this tool), run on the bundle by its absolute path
  const lint = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'validators', 'bank-lint.mjs');
  if (existsSync(lint)) {
    const r = spawnSync(process.execPath, [lint, '--bundle', bdir], { cwd: repoDir, encoding: 'utf8' });
    const lines = String(r.stdout || '').split('\n');
    out.push(...lines.filter((l) => /^(FAIL|WARN) /.test(l)).map((l) => (l.length > 220 ? `${l.slice(0, 217)}...` : l)));
    out.push(lines.find((l) => l.startsWith('BANK-LINT:')) || `bank-lint: no summary (${String(r.stderr || '').trim().slice(0, 160)})`);
  }
  return out.join('\n');
}

// P-087: bank units the agent parked with an "operator:" reason (outside its write-scope: the plan, a tool, the engine).
// Never re-dispatched, never a retry; one line for --status and COMPLETE.
function operatorLine(repoDir) {
  const map = readParked(repoDir);
  const ks = Object.keys(map).filter((k) => BANK_KEY_RE.test(k) && /^\s*operator:/i.test(map[k].reason || ''));
  return ks.length ? `operator: ${ks.map((k) => `${k} [${map[k].reason.replace(/^\s*operator:\s*/i, '')}]`).join('; ')} (fix it by hand, then --bank --unpark <key>)` : null;
}
function readParked(repoDir) {
  try { return JSON.parse(readFileSync(parkedFile(repoDir), 'utf8')); } catch { return {}; }
}
function writeParked(repoDir, map) {
  mkdirSync(scratchDir(repoDir), { recursive: true });
  writeFileSync(parkedFile(repoDir), `${JSON.stringify(map, null, 2)}\n`);
}

// ---------------------------------------------------------------------------
// auto mode text (docs/sprints/wip/orchestrate-multi-model-and-full-auto-2026-10-08.md 4.3)
// ---------------------------------------------------------------------------

const TRANSIENT_NOTE = 'No git of any kind (not even git status). A transient provider error (5xx, network, empty or malformed response): retry that same call up to 15 times, waiting 10 s and doubling to 5 min, before you give up.';

function autoBlock(b, cmd, statusCmd, phased = false, bank = false) {
  const it = bank ? 'unit' : 'scene';
  const parkLine = bank
    ? `Park: node tools/staged-generation/orchestrate.mjs --bundle ${b} --bank --park <unit id> "<reason>"   (unit ids: b1:plan, b3:assemble, b4:check, a batch's own id such as b2:q-001..q-015 or b2-verify:q-001..q-015, or just the failing questions: b2:<id>[,<id>] / b2-verify:<id>[,<id>]; parked questions are not offered again and B3 waits for them; an owner clears one with --unpark).
A parked unit never stops the run. COMPLETE is reached when only parked units are left (B3 is then not offered: the output lists the parked questions); STOPPED only for an ERROR: state, a missing harness tool, or three transient failures in a row on different units after 15 retries each (provider down).`
    : `Park: node tools/staged-generation/orchestrate.mjs --bundle ${b} --park <lesson>/<scene> "<reason>"   (parked scenes are not offered again; an owner clears one with --unpark).
A parked unit never stops the run. COMPLETE is reached when only parked scenes are left; STOPPED only for an ERROR: state, a missing harness tool, work still running elsewhere or still changing (the output says when to run continue; never release a scene yourself), or three transient failures in a row on different units after 15 retries each (provider down).`;
  return `
AUTO MODE. This run is stateless: all state is on disk. If you lose track, are compacted or restarted, just re-run:
  ${cmd}
and follow what it prints. Repeat until the FIRST line of its output is ${phased ? 'ORCH-STATUS: PHASE-COMPLETE, ORCH-STATUS: COMPLETE, ORCH-STATUS: STOPPED or ORCH-STATUS: PAUSED' : 'ORCH-STATUS: COMPLETE, ORCH-STATUS: STOPPED or ORCH-STATUS: PAUSED'} (PAUSED: print the message under it to me and end your turn).

Error classes (for a subagent that fails; log each with: node tools/staged-generation/orchestrate.mjs --bundle ${b} --event <kind> "<unit id or lesson/scene>" "<one line>")
| what you see | what to do | event kind |
|---|---|---|
| transient: 5xx, network, empty or malformed 200, "not a Message" | retry the SAME call up to 15 times, waits of 10 s doubling to 5 min; keep the unit's slot; not a failure | retry |
| usage or rate limit (429), or a report that says LIMIT: | log it with --event limit. TRANSIENT: re-offer the unit later in this run. PAUSED: launch nothing more; commit the units that report in this turn; end your turn. Never wait or sleep for a reset: the teacher types continue (units the limit killed are rolled back then) | limit (TRANSIENT: retry) |
| content filter or invalid request (400, e.g. error 1301) | never retry; park the ${it} and carry on | filter, then park |
| stall or kill (no output for 3x the median, interrupted, context limit) | do NOT release the ${it} yourself; park it (park abandons its open step: the next continue rolls its files back once quiet) and carry on | stall, then park |
| --commit prints OPEN after a normal report | re-run it once with the FAIL text appended (--begin it again first) | check |
| it prints OPEN a second time | park it | check, then park |
${parkLine}
After every round, and after every 10 reports, run \`${statusCmd}\` and print its output to me; that is the progress report.
Keep this session small: do not quote subagent reports back, one line each is enough; at a round boundary you may compact.
At the end: the units passed, retried and parked (with the unpark command for each parked ${it}), and the flags from the reports.${bank ? ' Then copy the BANK QUALITY lines from the final COMPLETE output verbatim (verify fixed count, bank-lint FAIL/WARN per rule): they are the owner\'s review list. COMPLETE is not the end: also print the NEXT (required) bank-close line from that output for the operator, and never run approve.mjs on a bank (the operator closes it with bank-close.mjs).' : ''}
`;
}

// ---------------------------------------------------------------------------
// output
// ---------------------------------------------------------------------------

// A unit may name its stage's own check (figures-lint, outline-lint, lesson-check, module-check,
// check-scene); otherwise its JSON outputs are validated. Kept in a file so the
// pasted prompt stays short.
function checksFileText(units) {
  return units.flatMap((u) => {
    if (u.checks && u.checks.length) return u.checks.map((c) => `${c.key}\t${c.cmd}`);
    const key = (u.prompt.match(/Targets?: (\S+?)[.,]?(?:\s|$)/) || [])[1] || u.id;
    if (u.check) return [`${key}\t${u.check}`];
    // no own check: each output must exist; a directory must hold JSON; every JSON file is validated (exit 1 on the first failure)
    const outs = (u.outputPaths || []).join(' ');
    return [`${key}\t(for f in ${outs}; do if [ -d "$f" ]; then set -- "$f"/*.json; [ -f "$1" ] || { echo "CHECK: $f has no JSON"; exit 1; }; node validators/validate.mjs "$@" || exit 1; elif [ -f "$f" ]; then case "$f" in *.json) node validators/validate.mjs "$f" || exit 1;; esac; else echo "CHECK: $f missing"; exit 1; fi; done)`];
  }).join('\n') + '\n';
}

const STATUS_PAD = 16;
const statusLine = (kind, rest) => `ORCH-STATUS: ${kind.padEnd(STATUS_PAD)}${rest}`;
const sceneCount = (units) => units.reduce((n, u) => n + ((u.sourcePaths || []).length || 1), 0);
const blockedPhase = (b) => (b.status === 'sanity' || b.status === 'verifying' ? 'finish' : 'build');
const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
// a blocked entry: a withheld unit (tag set: its own stage) or a scene (owned or waiting)
const blockedTag = (x) => (x.tag ? x.tag : x.status === 'waiting' ? '3' : blockedPhase(x) === 'finish' ? '3-verify' : '3');

// Decide what this call prints: CONTINUE with units, or one of the terminal states. Returns { line, prose, units?, checkUnits? }.
function classify(result, only, label) {
  const b = result.bundle || '';
  const parked = (result.blocked || []).filter((x) => x.status === 'parked');
  const stuck = (result.blocked || []).filter((x) => x.status !== 'parked');
  const bank = result.track === 'bank';
  const parkedTail = !parked.length ? '' : bank
    ? `\n${parked.length} parked bank unit(s):\n${parked.map((x) => `  ${x.unit}: ${x.reason}`).join('\n')}\nUnpark one with --bank --unpark <key> once it is fixed${parked.some((x) => /^b2/.test(x.unit || '')) ? '; B3 is not offered while a question is parked' : ''}.`
    : `\n${parked.length} parked scene(s):\n${parked.map((x) => `  ${x.lesson}/${x.name}: ${x.reason}`).join('\n')}\nUnpark one with --unpark <lesson>/<scene> once it is fixed; Stage 4 is not offered until parked scenes are resolved.`;
  if (result.stage === 'done') {
    if (result.filteredLessons) {
      const sel = result.filteredLessons.join(', ');
      return { line: statusLine('COMPLETE', `${b}: selected lessons (${sel}) done - nothing left to dispatch`), prose: `${b}: selected lessons (${sel}) done - nothing left to dispatch (other lessons remain; drop --lessons to continue them).` };
    }
    return { line: statusLine('COMPLETE', `${b}: done - nothing to dispatch (0 parked)`), prose: `${b}: done - nothing to dispatch.` };
  }
  // Bank Stage B5 is a script the operator runs (approval is an operator act): the agent work is complete
  if (bank && result.stage === 'b5') {
    return { line: statusLine('COMPLETE', `${b}: bank written, verified, assembled and spot-checked; Stage B5 (close) is the operator's script`), prose: `NEXT (required): node tools/staged-generation/bank-close.mjs --bundle ${b} --approve-by "<who>"  (never approve.mjs --all on a bank)\n${b}: no agent work left. Run the gates once now (it never approves without --approve-by): node tools/staged-generation/bank-close.mjs --bundle ${b}\nQuote its last line. The operator then runs: node tools/staged-generation/bank-close.mjs --bundle ${b} --approve-by "<who>"` };
  }
  if (result.stage === 'error') {
    return { line: statusLine('STOPPED', `ERROR: ${result.reason}`), prose: `ERROR: ${result.reason}\n(Not something to automate around - fix by hand, or rerun the relevant Stage 1a/B1 prompt yourself, then try again.)` };
  }
  if (result.stage === 'slides-fix') return { line: statusLine('STOPPED', `Stage 4 blocked: 3-slides FAIL in ${result.failing.join(', ')}`), prose: `${result.reason}` };
  const all = result.units || [];
  const visible = only ? all.filter((u) => only.has(tagOf(u))) : all;
  const hidden = only ? all.filter((u) => !only.has(tagOf(u))) : [];
  const reqRank = only ? Math.min(...[...only].map((t) => PHASE_RANK[phaseOf(t)])) : -1;
  // Phases do not overlap: anything of an EARLIER phase still pending, building or blocked stops this one.
  // Exception: build and finish are per scene (a scene's pass is offered only when that scene is ready), so a
  // finish-only run never waits for other scenes' builds.
  if (only) {
    const earlier = [];
    const gates = (ph) => PHASE_RANK[ph] < reqRank && !(ph === 'build' && reqRank === PHASE_RANK.finish && !bank) && !(ph === 'b2' && bank && reqRank === PHASE_RANK['b2-verify']);
    for (const u of hidden) { const ph = phaseOf(tagOf(u)); if (gates(ph)) earlier.push({ ph, n: (bank ? (u.checks || []).length : (u.sourcePaths || []).length) || 1 }); }
    for (const x of stuck) { const ph = phaseOf(blockedTag(x)); if (gates(ph)) earlier.push({ ph, n: 1 }); }
    if (earlier.length) {
      const first = [...new Set(earlier.map((e) => e.ph))].sort((x, y) => PHASE_RANK[x] - PHASE_RANK[y])[0];
      const k = earlier.filter((e) => e.ph === first).reduce((n, e) => n + e.n, 0);
      const msg = first === 'build'
        ? `build not finished (${k} scenes pending/building): run the build phase first`
        : bank ? `${first} not finished (${k} question(s) or unit(s) pending): run the ${first} phase first`
        : `${first} not finished (${k} unit(s) pending/in flight): run the ${first} phase first`;
      return { line: statusLine('STOPPED', msg), prose: `Not started: ${msg}.\nPhases do not overlap. Run: node tools/staged-generation/orchestrate.mjs --harness <h> --bundle ${b} --only ${first}` };
    }
  }
  if (visible.length) return { line: statusLine('CONTINUE', `${visible.length} units follow`), units: visible, allUnits: all, hiddenN: hidden.length };
  const relevant = only ? stuck.filter((x) => only.has(blockedTag(x)) || (x.status === 'waiting' && only.has('3'))) : stuck;
  if (relevant.length) {
    const lines = relevant.map((x) => `  ${x.id || x.scene}: ${x.reason}`).join('\n');
    const owned = relevant.filter((x) => x.status !== 'waiting');
    const after = Math.max(0, ...owned.map((x) => x.after || 0));
    const when = after ? `run continue after ${hhmm(after)}` : 'run continue when it has finished';
    const msg = owned.length
      ? `${owned.length} unit(s) or scene(s) still running elsewhere or still changing: left alone; ${when}`
      : `${relevant.length} scene(s) wait for a shared helper that is not being built; resolve by hand and re-run`;
    return {
      line: statusLine('STOPPED', msg),
      prose: `Nothing to dispatch right now - blocked:\n${lines}\n${owned.length ? `Nothing is lost: work that stopped is rolled back once its lease is over and its files are quiet. Then run: node tools/staged-generation/continue.mjs --bundle ${b}${bank ? ' --bank' : ''}` : 'Resolve it by hand and re-run this script.'}${parkedTail}`,
    };
  }
  if (hidden.length) {
    const m = sceneCount(hidden) + stuck.filter((x) => !relevant.includes(x)).length;
    // Name what the rest is waiting for, e.g. "(1 waits for build: run --only build)".
    const waits = [...new Set(hidden.map((u) => phaseOf(tagOf(u))).filter(Boolean))];
    const hint = waits.length ? ` - waiting: ${waits.map((w) => `${w} (run --only ${w})`).join(', ')}` : '';
    return { line: statusLine('PHASE-COMPLETE', `${label} has nothing left (${m} scenes wait for other phases${hint})`), prose: `${label}: nothing left for this phase; ${m} scene(s)/unit(s) wait for other phases${hint}.${parkedTail}` };
  }
  if (only && (stuck.length || result.stage !== 'done')) {
    const m = stuck.length;
    return { line: statusLine('PHASE-COMPLETE', `${label} has nothing left (${m} scenes wait for other phases)`), prose: `${label}: nothing left for this phase.${parkedTail}` };
  }
  if (parked.length) {
    return { line: statusLine('COMPLETE', `${b}: nothing left to dispatch but parked ${bank ? 'bank units' : 'scenes'} (${parked.length} parked)`), prose: `${b}: nothing to dispatch.${parkedTail}` };
  }
  return { line: statusLine('STOPPED', 'state not settled (no units, no blocked scenes, stage not done): re-run once; if it repeats, report it'), prose: 'Nothing to dispatch right now, and stage is not "done" - re-run this script; state may be mid-transition.' };
}

function renderBlock(harness, result, limit, rerunFlags = '', concurrency = 10, o = {}) {
  const { only = null, label = 'all', auto = false, runId = 'r0' } = o;
  const c = classify(result, only, label);
  if (!c.units) return { text: `${c.line}\n${c.prose}\n`, status: c.line };

  const allUnits = c.units;
  // Longest first (scenes in the unit, then arcade/game/helper-writer) so slow units start first; plan order breaks ties.
  const byCost = (us) => us.map((u, i) => [u, i]).sort(([a, i], [b, j]) => ((b.cost?.[0] || 0) - (a.cost?.[0] || 0)) || ((b.cost?.[1] || 0) - (a.cost?.[1] || 0)) || (i - j)).map(([u]) => u);
  const units = byCost(limit ? allUnits.slice(0, limit) : allUnits);
  const sequential = result.recommendedConcurrency === 'sequential' && units.length > 1;
  const sp = SPAWN[harness];
  const b = result.bundle;
  const oneRunB = units.some((u) => u.stage === 3 && !/ Pass: build\./.test(u.prompt));
  const buildOnly = !!(only && result.track !== 'bank' && !only.has('3-sanity') && !only.has('3-verify') && !only.has('3-look'));
  const hasLook = units.some((u) => u.stage === '3-look');
  const hasPass = units.some((u) => u.stage === '3-sanity' || u.stage === '3-verify' || (u.stage === 3 && / Pass: build\./.test(u.prompt)));
  const bank = result.track === 'bank';
  const baseCmd = `node tools/staged-generation/orchestrate.mjs --harness ${harness} --bundle ${b}${bank ? ' --bank' : ''}${rerunFlags}`;
  const statusCmd = `node tools/staged-generation/orchestrate.mjs --bundle ${b}${bank ? ' --bank' : ''} --status${only ? ` --only ${label.replace(/\+/g, ',')}` : ''}${result.part ? ` --part ${result.part}` : ''}`;
  const beginCmd = `node tools/staged-generation/orchestrate.mjs --bundle ${b} --begin <id> --harness ${harness} --run ${runId}`;
  const commitCmd = `node tools/staged-generation/orchestrate.mjs --bundle ${b} --commit <id>`;
  const retry = `re-run that unit once with the FAIL text appended to its prompt (run --begin for it again first; a re-run resumes from the design note and its Progress lines)`;

  const plan = sequential
    ? `Run them ONE AT A TIME with ${sp.tool}: spawn a unit, wait for its report, finish its steps under "After each report", then the next. (This stage is sequential on purpose: consecutive runs share a doc-reading prefix in the prompt cache.)`
    : sp.rolling === false
    ? `Run them in batches of ${concurrency} with ${sp.tool}: put all of a batch's calls in ONE message. That message returns only when the whole batch has finished (this harness cannot refill mid-batch), so do the "After each report" steps for every unit of the batch, then launch the next batch. Do not claim to refill a queue; you cannot. Do not end your turn between batches: after each batch print one progress line (units passed so far), then launch the next; stop only after the last batch.`
    : `Run them as a rolling pool with ${sp.tool}: keep ${Math.min(concurrency, units.length)} subagent(s) alive at once (the pool is ${concurrency}, but this round has ${units.length} unit(s)). Launch the first ${Math.min(concurrency, units.length)} now. Never wait for a whole group: each time a unit finishes, do its "After each report" steps and immediately launch the next unlaunched unit, so the pool stays full; when several finish together, refill every free slot in the same turn. ${sp.wait} If your harness rejects that many alive at once, lower the pool size to what it accepts and carry on.`;
  const stuckRule = sequential || sp.rolling === false ? '' : auto && bank
    ? `\nA unit that runs far longer than its siblings (over 3x the median finished time) must not stall the pool: it only holds its own slot. If it is killed or you stop it, park its unit id (see AUTO MODE; park abandons its open step) and carry on.`
    : auto
    ? `\nA unit that runs far longer than its siblings (over 3x the median finished time) must not stall the pool: it only holds its own slot. If it is killed or you stop it, do NOT release it; park it (see AUTO MODE; park abandons its open step) and carry on.`
    : `\nA unit that runs far longer than its siblings (over 3x the median finished time) must not stall the pool: it only holds its own slot. If you can stop it, do so, re-run it once with a note that the first run stalled (run --begin for it again first; the re-run resumes from the design note's Progress lines), and if that stalls too, stop and tell me.`;
  const opRule = bank ? ' A report that says OPERATOR: (the agent parked its own unit with an "operator:" reason: a plan, tool or engine defect outside its write-scope) is never re-run and is not a failure: do not --begin it again; list it in your summary.' : '';
  const failRule = auto ? `a second failure: park the ${bank ? 'failing question ids (b2:<id> or b2-verify:<id>, or the unit id if it failed as a whole)' : 'scene'} (AUTO MODE) and carry on` : 'a second failure: stop and tell me';
  const checksName = `orchestrate-checks-${label}.txt`;

  const body = `Drive the ${units.length} units below${units.length < allUnits.length ? ` (of ${allUnits.length} available)` : ''}${c.hiddenN ? ` (${c.hiddenN} more unit(s) belong to other phases and are not shown)` : ''} to completion for bundle ${b}. Each UNITS line is "[<id>] <prompt>": the prompt is the complete prompt for one fresh subagent; the [<id>] prefix is not part of it.

DISPATCH
${plan}${stuckRule}
Per unit: ${sp.how}${bank && harness === 'antigravity' ? ' Model split: writers Hydrogen, verifiers Neon, never the writer.' : ''}
Right before you spawn a unit, run: ${beginCmd}   (<id> = the unit's [id]; it snapshots the unit's files). Spawn it only when that prints BEGIN. BLOCKED: skip that unit this round (another run holds its files).${units.some((u) => u.claim) ? ' B2 / B2-verify prompts are the same for every unit of a stage on purpose (a shared cached prefix): each agent claims one unit you began (its report starts CLAIMED <id>); commit the id its report names.' : ''} PAUSED: launch nothing more; still commit the units that report this turn, then print the message to me and end your turn.
Note appended to every unit prompt: "${NOTE(b, auto)}"${buildOnly ? '\nThis round runs ONLY the build pass. ' + (oneRunB ? 'Each unit is the whole scene (build + verify); a one-run scene ends at look-pending with the default split-look, and only the look is left for --only finish.' : 'Sanity and verify are the finish phase: do not run them now, and do not start them even if a build reports a FAIL.') + ' Use a fresh subagent for every unit.' : hasPass ? '\nStage 3 runs as passes on one scene: build, then sanity (only when the build\'s quick check failed), then verify; each is a fresh subagent and the re-run below prints the next pass of each scene. Use a fresh subagent for every unit, never one that already ran a pass of that scene.' : ''}${hasLook ? '\n3-look units read screenshots: give them to a subagent that can view images; if none can, skip them and say so. A unit that reports "LOOK: no vision" changed nothing: re-run it on a subagent that can view images, or skip it. A 3-look unit is ONE PASS on one scene; a scene still look-pending after it comes back as the next pass in the re-run below (3 passes at most): that is intended.' : ''}

After each report
${bank ? `1. Bank units log their own section with node tools/log.mjs add: append nothing to courses/${b}/GENERATION-LOG.md for them (B2-verify says "LOG TEXT: none").
2. Run: ${commitCmd}   It runs the unit's own checks, one key per question id (B2: validates the file and runs bank-lint's FAIL rules on it; B2-verify: the question is marked in BANK-VERIFY.md and unchanged since), keeps the files of each key that passes, and prints FAIL <key>: <text> per failing key and one PASS line for the rest, then COMMITTED <id> or OPEN <id>. A B2-verify report must also give its PASS line. A B3 report that says RE-VERIFY (bank-lint FAIL fixed, bank not written): run ${commitCmd} --no-check instead and go straight to the re-run below; it offers B2-verify for those ids, then B3 again. On OPEN, ${retry}; ${failRule}.${opRule}` : `1. ${buildOnly ? (oneRunB ? 'A one-run unit (its line has no "Pass:", e.g. an arcade scene) closes its scene and reports LOG TEXT: append its `## ` section at the END of courses/'+b+'/GENERATION-LOG.md, verbatim; do not merge headings. A build-pass unit reports no LOG TEXT: append nothing for it.' : 'Build-pass units report no LOG TEXT: there is nothing to append to the log in this round.') : `A Stage 3 pass that closed its scene reports LOG TEXT: append its \`## \` section at the END of courses/${b}/GENERATION-LOG.md, verbatim; do not merge headings; skip it when it says "LOG TEXT: none" (a look pass that did not close its scene). Units of other stages log their own section with node tools/log.mjs add: append nothing for them.`}
2. ${!buildOnly && !units.some((u) => u.stage === 3 || u.stage === '3-sanity') ? `Every unit's report must contain its check's PASS line (a unit with several scenes: one per scene). Then run: ${commitCmd}   It re-runs the unit's own check(s) (Stage 3: check-scene on each scene; verify also checks that the design note reached Status: done), keeps the files of each key that passes, and prints PASS <key> / FAIL <key>: <text> per key, then COMMITTED <id> or OPEN <id>. On OPEN` : buildOnly ? `A build unit reports one line per scene ("BUILD <Scene>: check-quick PASS|FAIL; requests: N; tests file: written (not run); note ..."). PASS and FAIL are both a finished build: a FAIL is repaired by the sanity pass of the finish phase, which you do NOT run in this round; do not re-run the unit for it. Keep every scene's requests count: N above 0 means the stub or slide has a problem the owner must see (the lines are under ## Requests in its design note); list them in your final summary. Then run: ${commitCmd}   For a build pass it checks only that each scene handed over (its design note moved on), so a check-quick FAIL still commits; it prints PASS <key> / FAIL <key>: <text> per scene, then COMMITTED <id> or OPEN <id>.${oneRunB ? ' A one-run unit (no "Pass:" in its line, e.g. an arcade scene) is different: its report must contain check-scene\'s PASS line (it closes the scene, no later pass), and --commit runs check-scene itself.' : ''} If a report is missing a scene, or --commit prints OPEN` : `A build or sanity unit reports one line ("BUILD <Scene>: check-quick PASS|FAIL; requests: N; ..."): a FAIL in that line is fine, the next pass fixes it; N above 0 is listed in your final summary. Any other unit's report must contain its check's PASS line (a unit with several scenes: one per scene). Then run, for every unit: ${commitCmd}   (a build or sanity pass: its check is the handover only, so a check-quick FAIL still commits). It prints PASS <key> / FAIL <key>: <text> per scene, then COMMITTED <id> or OPEN <id>. On OPEN`}, ${retry}; ${failRule}.`}
${auto ? '' : `\nA report that says LIMIT: (a usage or rate limit) or a spawn that fails with one: run node tools/staged-generation/orchestrate.mjs --bundle ${b} --event limit <id> "<error text>". If it prints TRANSIENT, launch that unit again later in this run. If it prints PAUSED, launch nothing more, commit the units that report this turn, tell me, and end your turn. Never wait for a reset: I run continue.\n`}
When every unit has passed${auto ? ' (or been parked)' : ''}, ${auto || buildOnly ? `run \`${statusCmd}\` and print it, then ` : ''}run \`${baseCmd}\` and follow the block it prints the same way (do not assume what is left).
At the end, give me one summary: units passed, units retried, flags from the reports.
${auto ? autoBlock(b, baseCmd, statusCmd, !!only, bank) : ''}
UNITS   (each line: [<id>] <prompt>; the [<id>] prefix is not part of the subagent prompt)
${units.map((u) => `[${u.id}] ${u.prompt}`).join('\n')}
`;
  // PROMPT END is always the last line printed: operator notes (o.header) go above PROMPT START.
  const text = `${c.line}\n${o.header ? `${o.header}\n` : ''}===== PROMPT START =====\n${body}===== PROMPT END =====\n`;
  return { text, body, checks: checksFileText(units), status: c.line, units };
}


function writeScratchFile(repoDir, label, text, checks) {
  const dir = scratchDir(repoDir);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `orchestrate-prompt-${label}.md`), text);
  if (checks) writeFileSync(path.join(dir, `orchestrate-checks-${label}.txt`), checks);
}

// Pause state and open steps (A2), for --status.
function pauseAndOpenLines(repoDir, bundleId, now = Date.now()) {
  const out = [];
  const p = readPause(repoDir, bundleId);
  if (!p) out.push('pause: none');
  else if (p.resetAt && Date.parse(p.resetAt) <= now) out.push(`pause: over (reset time ${resetWords(p.resetAt, now)} passed; the next dispatch goes on): ${p.reason}`);
  else out.push(`pause: PAUSED since ${hhmm(Date.parse(p.since))}, resets around ${p.resetAt ? resetWords(p.resetAt, now) : 'unknown'}: ${p.reason}`);
  const set = txnSettings(repoDir, bundleId);
  const byUnit = new Map();
  for (const k of openKeys(repoDir, bundleId)) byUnit.set(k.unit, [...(byUnit.get(k.unit) || []), k]);
  if (!byUnit.size) { out.push('open steps: none'); return out; }
  out.push(`open steps (${byUnit.size}; lease ${set.leaseMin} min, quiet ${set.quietMin} min):`);
  for (const [unit, ks] of byUnit) {
    const last = Math.max(0, ...ks.map((k) => lastChange(repoDir, k.scope)));
    const gone = ks.every((k) => isGone({ ...k, lastChange: last }, { now, ...set }));
    const k0 = ks[0];
    const parts = [unit, `attempt ${Math.max(...ks.map((k) => k.attempt))}`, `run ${k0.run || '-'}`, `harness ${k0.harness || '-'}`, `last change ${last ? hhmm(last) : 'none'}`,
      ks.some((k) => k.abandoned) ? 'parked' : null, gone ? 'gone (the next dispatch or continue rolls it back)' : 'live', ks.length > 1 ? `(${ks.length} keys)` : null];
    out.push(`  ${parts.filter(Boolean).join(' ')}`);
  }
  return out;
}

// ---------------------------------------------------------------------------
// --status: read-only progress report
// ---------------------------------------------------------------------------

function sceneCounts(repoDir, bundleId, bundleDir, part) {
  const parts = partsOf(bundleDir);
  const lessons = parts.length ? (part ? [part] : parts).flatMap((p) => lessonsForBundle(bundleDir, p)) : lessonsForBundle(bundleDir, null);
  const scenes = sceneStates(bundleDir, lessons);
  const rows = { build: { done: 0, fly: 0, pending: 0, parked: 0 }, sanity: { done: 0, fly: 0, pending: 0, parked: 0 }, verify: { done: 0, fly: 0, pending: 0, parked: 0 }, look: { done: 0, fly: 0, pending: 0, parked: 0 } };
  const flying = [];
  for (const sc of scenes) {
    const text = existsSync(sc.design) ? readFileSync(sc.design, 'utf8') : '';
    const sanityDone = /^-\s.*\bsanity end\b/m.test(text);
    const pass = { fresh: 'build', building: 'build', 'build-pending': 'build', 'sanity-pending': 'sanity', sanity: 'sanity', 'verify-pending': 'verify', verifying: 'verify', 'look-pending': 'look', 'review-pending': null, done: null }[sc.status];
    // raw status of the note (sceneStates rewrites released ones)
    if (sc.parkedReason) { rows[pass || 'look'].parked += 1; continue; }
    const st = sc.status;
    const built = !['fresh', 'building'].includes(st);
    if (built) rows.build.done += 1; else if (st === 'building') rows.build.fly += 1; else rows.build.pending += 1;
    if (st === 'sanity') rows.sanity.fly += 1; else if (st === 'sanity-pending') rows.sanity.pending += 1; else if (sanityDone) rows.sanity.done += 1;
    if (st === 'verifying') rows.verify.fly += 1; else if (st === 'verify-pending') rows.verify.pending += 1; else if (['look-pending', 'done'].includes(st)) rows.verify.done += 1;
    if (st === 'look-pending') rows.look.pending += 1; else if (st === 'done') rows.look.done += 1;
    if (['building', 'sanity', 'verifying'].includes(st)) flying.push(`${sc.lesson}/${path.basename(sc.scene, '.js')} (${st})`);
  }
  return { rows, flying, total: scenes.length, lessons };
}

function statusReport(repoDir, bundleId, args, onlySet) {
  const bundleDir = path.join(repoDir, 'courses', bundleId);
  const want = (t) => !onlySet || onlySet.has(t);
  const out = [`STATUS ${bundleId}${args.part ? ` part ${args.part}` : ''}${onlySet ? ` (only ${[...onlySet].join(' ')})` : ''}`];
  const result = args.bank ? unitsForBankState(repoDir, bundleId, args.bankBatchSize) : unitsForState(repoDir, bundleId, args.order);
  out.push(`current stage: ${result.stage}`);
  if (!args.bank) {
    const c = sceneCounts(repoDir, bundleId, bundleDir, args.part);
    const lessonFiles = c.lessons.filter((l) => existsSync(path.join(bundleDir, 'lessons', `les-${lessonSlug(l.id)}.json`))).length;
    if (want('2')) out.push(`stage 2 (lessons):   done ${lessonFiles}/${c.lessons.length}`);
    const row = (tag, name, r) => (want(tag) ? out.push(`${tag.padEnd(9)} ${name.padEnd(7)} done ${String(r.done).padStart(3)}  in flight ${String(r.fly).padStart(2)}  pending ${String(r.pending).padStart(3)}  parked ${String(r.parked).padStart(2)}`) : null);
    out.push(`stage 3 (${c.total} scenes):`);
    row('3', 'build', c.rows.build); row('3-sanity', 'sanity', c.rows.sanity); row('3-verify', 'verify', c.rows.verify); row('3-look', 'look', c.rows.look);
    if (c.flying.length) out.push(`in flight: ${c.flying.slice(0, 10).join(', ')}${c.flying.length > 10 ? ', ...' : ''}`);
    const parked = readParked(repoDir);
    const keys = Object.keys(parked).filter((k) => !BANK_KEY_RE.test(k));
    if (keys.length) out.push(`parked (${keys.length}): ${keys.map((k) => `${k} [${parked[k].reason}]`).join('; ')}`);
    if (result.stage === 4 && want('4')) out.push('stage 4: module export is next');
  } else {
    const c = result.counts;
    const units = result.units || [];
    const n = (tag) => units.filter((u) => u.stage === tag).length;
    const parked = readParked(repoDir);
    const pk = Object.keys(parked).filter((k) => BANK_KEY_RE.test(k));
    const pn = (tag) => pk.filter((k) => k.startsWith(`${tag}:`)).length;
    if (want('b1')) out.push(`b1        plan    ${result.stage === 'b1' ? `pending${pn('b1') ? ' (parked)' : ''}` : 'done'}`);
    if (c) {
      if (want('b2')) out.push(`b2        write   done ${String(c.written).padStart(3)}/${c.planned}  pending ${String(c.missing).padStart(3)}  parked ${String(pn('b2')).padStart(2)}  (${n('b2')} unit(s) now)`);
      if (want('b2-verify')) out.push(`b2-verify check   done ${String(c.verified).padStart(3)}/${c.planned}  pending ${String(c.unverified).padStart(3)}  parked ${String(pn('b2-verify')).padStart(2)}  (${n('b2-verify')} unit(s) now)`);
    }
    if (want('b3')) out.push(`b3        assemble ${['b4', 'b5', 'done'].includes(result.stage) ? 'done' : result.stage === 'b3' ? `pending${pn('b3') ? ' (parked)' : ''}` : c && c.parked ? `waits: ${c.parked} question(s) parked` : 'waits for b2 and b2-verify'}`);
    if (want('b4')) out.push(`b4        check   ${['b5', 'done'].includes(result.stage) ? 'done' : result.stage === 'b4' ? `pending${pn('b4') ? ' (parked)' : ''}` : 'waits for b3'}`);
    out.push(`b5        close   ${result.stage === 'done' ? 'done' : result.stage === 'b5' ? 'ready: node tools/staged-generation/bank-close.mjs --bundle ' + bundleId + ' --approve-by "<who>" (operator)' : 'waits for b4'}`);
    { const ol = operatorLine(repoDir); if (ol) out.push(ol); }
    { const fl = approvedButUnclosedFlag(bundleDir); if (fl) out.push(`${fl}  -> run: node tools/staged-generation/bank-close.mjs --bundle ${bundleId} --approve-by "<who>"`); }
    if (pk.length) out.push(`parked (${pk.length}): ${pk.map((k) => `${k} [${parked[k].reason}]`).join('; ')}`);
    const assembled = (() => { try { return readdirSync(path.join(repoDir, 'courses', bundleId, 'banks')).some((f) => f.endsWith('.json')); } catch { return false; } })();
    if (assembled || ['b3', 'b3-blocked', 'b4', 'b5', 'done'].includes(result.stage)) out.push(bankQuality(repoDir, bundleId));
    const run = writeBankRun(repoDir, bundleId);
    if (run) out.push(`run: ${run.units} unit(s), ${run.agents} agent(s), ${run.retries} retr${run.retries === 1 ? 'y' : 'ies'}${run.span ? `, ${run.span.wallMin} min span` : ''} (courses/${bundleId}/build/bank-run.json)`);
  }
  out.push(...pauseAndOpenLines(repoDir, bundleId));
  const ev = readLedger(repoDir);
  const counts = Object.fromEntries(ERROR_KINDS.map((k) => [k, ev.filter((e) => e.kind === k).length]));
  out.push(`errors: ${ERROR_KINDS.map((k) => `${k} ${counts[k]}`).join('  ')}`);
  out.push(`steps: ${STEP_KINDS.map((k) => `${k} ${ev.filter((e) => e.kind === k).length}`).join('  ')}`);
  if (ev.length) {
    const mins = Math.round((Date.now() - Date.parse(ev[0].t)) / 60000);
    out.push(`wall time since the first ledger event: ${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}m (first event ${ev[0].t})`);
    out.push('last events:');
    for (const e of ev.slice(-10)) out.push(`  ${e.t.slice(11, 19)}Z ${e.kind.padEnd(7)} ${e.unit}${e.attempt > 1 ? ` #${e.attempt}` : ''}: ${e.text}`);
  } else out.push('ledger: no events yet (build/scratch/<bundle>/orchestrate-ledger.ndjson)');
  out.push('(tokens and quota are not visible to these tools)');
  return out.join('\n');
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// A2 steps (docs/sprints/wip/a2-pause-resume-design-2026-11-23.md): --begin, --commit, --pause, park abandon, last run
// ---------------------------------------------------------------------------

const trackOf = (id) => (BANK_KEY_RE.test(String(id || '')) ? 'bank' : 'lesson');
const lastRunFile = (repoDir, track) => path.join(scratchDir(repoDir), `orchestrate-last-run-${track}.json`);
// the units dispatches handed out (id -> what --begin needs): a bank batch id shifts as questions get written
const unitsFile = (repoDir) => path.join(scratchDir(repoDir), 'orchestrate-units.json');
const UNITS_KEEP = 400;
const MIN = 60000;
const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };

// r<yyyymmddhhmmss>-<4 hex>: the lease's session id (Math.random: crypto is not on every host)
function makeRunId(d = new Date()) {
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
  return `r${stamp}-${Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')}`;
}

// this dispatch's argv minus the one-shot force flags; continue.mjs re-runs it
function writeLastRun(repoDir, track, argv, runId) {
  const keep = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--force-rebuild') continue;
    if (argv[i] === '--force-scene') { i += 1; continue; }
    keep.push(argv[i]);
  }
  mkdirSync(scratchDir(repoDir), { recursive: true });
  writeFileSync(lastRunFile(repoDir, track), `${JSON.stringify({ t: new Date().toISOString(), runId, argv: keep }, null, 1)}\n`);
}

function rememberUnits(repoDir, units) {
  const map = readJson(unitsFile(repoDir), {});
  for (const u of units) {
    delete map[u.id];
    map[u.id] = { t: new Date().toISOString(), id: u.id, stage: u.stage, writeScope: u.writeScope || null, checks: u.checks || null, check: u.check || null, ...(u.claim ? { claim: u.claim } : {}) };
  }
  const ids = Object.keys(map);
  for (const id of ids.slice(0, Math.max(0, ids.length - UNITS_KEEP))) delete map[id];
  mkdirSync(scratchDir(repoDir), { recursive: true });
  writeFileSync(unitsFile(repoDir), `${JSON.stringify(map, null, 1)}\n`);
}

// The next.mjs setters a dispatch uses. quiet: no operator notes on stderr (--begin).
function applySetters(args, repoDir, bundleId, quiet = false) {
  setSplitLook(args.splitLook !== false);
  setOnePass(args.onePass);
  setNoCalibration(args.noCalibrationImages);
  setWeb(args.web);
  setInteractive(args.interactiveAsync ? 'async' : false, { noLive: true });
  if (!quiet && stickyInteractive(repoDir, bundleId).length && stickyMode(repoDir, bundleId) === 'live') console.error(`note: bundle.json "interactive" ignored here (orchestrate cannot take answers); ${INTERACTIVE_MSG}`);
  setReview(args.review);
  setUnitFilter(args.lessons, args.shard);
  setBundledDocs(args.bundledDocs !== false, repoDir);
  if (!quiet) warnStaleBundles(repoDir);
  setSceneBatch(args.scenesPerAgent);
  for (const k of ['sanity', 'verify', 'look']) setPassBatch(k, args.passBatch?.[k] ?? 1);
  setForceRebuild(args.forceRebuild);
  setActivePart(args.part);
  setParked(Object.fromEntries(Object.entries(readParked(repoDir)).map(([k, v]) => [k, v.reason])));
}

function currentResult(args, repoDir, bundleId, quiet = false) {
  applySetters(args, repoDir, bundleId, quiet);
  const result = args.bank ? unitsForBankState(repoDir, bundleId, args.bankBatchSize) : unitsForState(repoDir, bundleId, args.order);
  result.bundle = result.bundle || bundleId;
  // a unit still waiting for the operator's answer in its steer file is not dispatched
  if (result.units) {
    if (!quiet) for (const u of result.units.filter((x) => x.waiting)) console.error(waitingLine(u.waiting));
    result.units = result.units.filter((x) => !x.waiting);
  }
  return result;
}

// An open unit (the one retry) needs only its id: txn keeps the first snapshot. Else the current units, with the
// flags of the track's last dispatch, else what a dispatch handed out.
function findUnit(repoDir, bundleId, id) {
  const st = foldJournal(readJournal(repoDir, bundleId)).get(id);
  if (st && [...st.keys.values()].some((k) => k.open)) return { unit: { id }, open: true };
  const track = trackOf(id);
  const saved = readJson(lastRunFile(repoDir, track), null);
  try {
    const a = parseArgs(saved && Array.isArray(saved.argv) ? saved.argv.filter((x) => x !== '--interactive') : []);
    a.bank = track === 'bank';
    const u = (currentResult(a, repoDir, bundleId, true).units || []).find((x) => x.id === id);
    if (u) return { unit: u };
  } catch { /* fall back to the handed-out list */ }
  const known = readJson(unitsFile(repoDir), {})[id];
  return known ? { unit: known } : null;
}

async function doBegin(args, repoDir, bundleId) {
  const id = args.begin;
  const pc = await pauseCheck({ repoDir, bundleId, harness: args.harness || null, unit: id, read: true });
  if (!pc.go) { console.log(`PAUSED ${pc.reason}\n${pc.message}`); process.exitCode = 3; return; }
  const f = findUnit(repoDir, bundleId, id);
  if (!f) { console.log(`UNKNOWN ${id}: not among the current units; re-run the dispatch and use an id from its UNITS lines`); process.exitCode = 2; return; }
  if (!f.open) {
    const hits = overlapping(repoDir, bundleId, f.unit).filter((k) => k.unit !== id);
    if (hits.length) {
      const last = Math.max(0, ...hits.map((k) => lastChange(repoDir, k.scope)));
      console.log(`BLOCKED ${id}: its files overlap ${[...new Set(hits.map((k) => k.unit))].join(', ')}, still running elsewhere (last change ${last ? hhmm(last) : 'none'}). Do not launch it now; a later dispatch offers it again.`);
      process.exitCode = 4;
      return;
    }
  }
  const r = txnBegin(repoDir, bundleId, f.unit, { run: args.run || null, harness: args.harness || null });
  rmSync(path.join(txnUnitDir(repoDir, bundleId, id), CLAIM_LOCK), { force: true }); // a re-run is claimable again
  console.log(`BEGIN ${id} (attempt ${r.attempt})`);
}

// ---------------------------------------------------------------- claim (P-083)
const CLAIM_LOCK = 'claim.lock';
const CLAIM_STAGES = { B2: 'b2:', 'B2-verify': 'b2-verify:' };
// "... Stage: B2. Bundle: b. Target: x, y. Types: ... Read also: ..." -> prompt "... Bundle: b. Run: R. <claim step>", claim "Target: ..."
function claimSplit(u, bundleId, runId) {
  if (typeof u.prompt !== 'string') return;
  const m = / Stage: (B2|B2-verify)\. Bundle: [^ ]+\.( Target: .*)$/.exec(u.prompt);
  if (!m || !String(u.id).startsWith(CLAIM_STAGES[m[1]])) return;
  u.claim = m[2].trim();
  u.prompt = `${u.prompt.slice(0, u.prompt.length - m[2].length)} Run: ${runId}. Once you have read that file, before any other command, run: node tools/staged-generation/orchestrate.mjs --bundle ${bundleId} --claim ${m[1]} --run ${runId} - it prints CLAIMED <unit> and your Target (and Types, Read also): those are your ids; start your report with that CLAIMED line. NO UNIT: report "NO UNIT" and stop.`;
}

function doClaim(args, repoDir, bundleId) {
  const stage = args.claim;
  const pre = CLAIM_STAGES[stage];
  if (!pre || !args.run) { console.error(`--claim <${Object.keys(CLAIM_STAGES).join('|')}> --run <run id>`); process.exitCode = 2; return; }
  const known = readJson(unitsFile(repoDir), {});
  const cands = [...foldJournal(readJournal(repoDir, bundleId)).values()]
    .filter((u) => u.unit.startsWith(pre))
    .map((u) => ({ id: u.unit, keys: [...u.keys.values()].filter((k) => k.open && k.run === args.run) }))
    .filter((u) => u.keys.length)
    .sort((a, b) => String(a.keys[0].t).localeCompare(String(b.keys[0].t)) || a.id.localeCompare(b.id));
  for (const c of cands) {
    const dir = txnUnitDir(repoDir, bundleId, c.id);
    try { writeFileSync(path.join(dir, CLAIM_LOCK), `${JSON.stringify({ t: new Date().toISOString(), run: args.run, pid: process.pid })}\n`, { flag: 'wx' }); } catch { continue; }
    const text = known[c.id]?.claim || `Target: ${c.id.slice(pre.length).replace('..', ' to ')}.`;
    console.log(`CLAIMED ${c.id}\n${text.replace(/\. (?=(Types|Read also): )/g, '.\n')}`);
    return;
  }
  console.log(`NO UNIT: no ${stage} unit begun in run ${args.run} is left unclaimed`);
  process.exitCode = 1;
}

async function doCommit(args, repoDir, bundleId) {
  const id = args.commit;
  const st = foldJournal(readJournal(repoDir, bundleId)).get(id);
  if (!st) { console.log(`NOT BEGUN ${id}: no --begin was recorded, so nothing can be committed; check its report by hand, and run --begin before every spawn`); process.exitCode = 2; return; }
  const ks = [...st.keys.values()];
  const open = ks.filter((k) => k.open).map((k) => k.key);
  if (!open.length) {
    const by = new Set(ks.map((k) => k.closedBy));
    if (by.has('rollback')) { console.log(`ROLLED BACK ${id}: recover restored its files before this report (lease over, files quiet); run the unit again (--begin first)`); process.exitCode = 1; return; }
    console.log(by.has('release') && !by.has('commit') ? `RELEASED ${id}: the owner closed it; nothing to commit` : `COMMITTED ${id} (already)`);
    return;
  }
  const res = args.noCheck ? open.map((key) => ({ key, ok: true, text: 'check skipped' })) : runChecks(repoDir, bundleId, id);
  // P-083: the lead's context is re-sent every turn: FAIL lines in full, the passing keys on one line
  for (const r of res) if (!r.ok) console.log(`FAIL ${r.key}: ${r.text || 'check failed'}`);
  const passKeys = res.filter((r) => r.ok).map((r) => r.key);
  if (passKeys.length) console.log(`PASS ${passKeys.length === 1 ? passKeys[0] : `${passKeys.length} keys (${passKeys[0]}..${passKeys[passKeys.length - 1]})`}`);
  const pass = res.filter((r) => r.ok).map((r) => r.key);
  if (pass.length) txnCommit(repoDir, bundleId, id, pass, { harness: args.harness || null, text: args.noCheck ? 'check skipped' : '' });
  const failed = res.length - pass.length;
  if (failed) { console.log(`OPEN ${id}: ${failed} key(s) failed`); process.exitCode = 1; } else console.log(`COMMITTED ${id}`);
  // A3: one fresh quota reading for the history (learned unit cost); a failed read never blocks the commit
  const harness = args.harness || (ks.find((k) => k.harness) || {}).harness || null;
  await quotaReading({ repoDir, bundleId, harness, unit: id, why: 'commit' });
}

// --reset: ISO, 18:30, 6pm, "in 2 hours". undefined = not given (writePause reads the reason); null = could not parse.
function parseResetArg(v, now = Date.now()) {
  if (v === undefined || v === null) return undefined;
  if (/^\d{4}-\d\d-\d\d/.test(v) && !Number.isNaN(Date.parse(v))) return new Date(Date.parse(v)).toISOString();
  return parseResetTime(`resets ${v}`, now) || parseResetTime(v, now) || null;
}

// Park: abandon the open key(s) of the parked scenes / bank keys; recover rolls them back once their files are quiet.
function abandonParked(repoDir, bundleId, parkKeys, harness) {
  const hits = new Map();
  for (const k of openKeys(repoDir, bundleId)) {
    const match = parkKeys.some((pk) => {
      const bank = /^(b1|b2|b2-verify|b3|b4):(.+)$/.exec(pk);
      if (bank) return k.unit === pk || (k.unit.split(':')[0] === bank[1] && k.key === bank[2]);
      return k.key === `simulations/${pk}.stub.md` || k.key.endsWith(`/simulations/${pk}.stub.md`);
    });
    if (match) hits.set(k.unit, [...(hits.get(k.unit) || []), k.key]);
  }
  for (const [unit, keys] of hits) txnAbandon(repoDir, bundleId, unit, keys, { harness: harness || null, text: 'parked' });
  return [...hits].map(([unit, keys]) => `${unit} ${keys.join(' ')}`);
}

// Dispatch: blocked entries for withheld units (overlap an open key) and owned scenes left after light recover.
function annotateBlocked(repoDir, bundleId, result, rec) {
  const { leaseMin, quietMin } = txnSettings(repoDir, bundleId);
  const afterOf = (k) => Math.max(k.abandoned ? 0 : Date.parse(k.leaseUntil) || 0, (k.lastChange || Date.parse(k.t)) + quietMin * MIN);
  const withheld = [];
  if (result.units) {
    const keep = [];
    for (const u of result.units) {
      const hits = overlapping(repoDir, bundleId, u, rec.live);
      if (!hits.length) { keep.push(u); continue; }
      const last = Math.max(0, ...hits.map((k) => k.lastChange || 0));
      withheld.push({ id: u.id, tag: tagOf(u), status: 'running', after: Math.max(...hits.map(afterOf)), reason: `still running elsewhere (last change ${last ? hhmm(last) : 'none'})` });
    }
    result.units = keep;
  }
  const blocked = (result.blocked || []).map((x) => {
    if (x.status === 'parked' || x.status === 'waiting' || !x.scene) return x;
    const live = rec.live.filter((k) => k.scope.some((e) => e === x.scene || e === x.scene.replace(/\.js$/, '.design.md')));
    if (live.length) {
      const last = Math.max(0, ...live.map((k) => k.lastChange || 0));
      return { ...x, after: Math.max(...live.map(afterOf)), reason: `still running elsewhere (last change ${last ? hhmm(last) : 'none'})` };
    }
    const n = rec.stillOwned.find((o) => o.label === `${x.lesson}/${x.name}`);
    if (n) return { ...x, after: n.mtime + leaseMin * MIN, reason: `still changing: left alone, run continue after ${hhmm(n.mtime + leaseMin * MIN)}` };
    return x;
  });
  result.blocked = [...blocked, ...withheld];
  return withheld;
}

function sceneKeyExists(repoDir, bundleId, key) {
  const bundleDir = path.join(repoDir, 'courses', bundleId);
  const parts = partsOf(bundleDir);
  const lessons = parts.length ? parts.flatMap((p) => lessonsForBundle(bundleDir, p)) : lessonsForBundle(bundleDir, null);
  return sceneStates(bundleDir, lessons).some((sc) => `${sc.lesson}/${path.basename(sc.scene, '.js')}` === key);
}

// P-087: a bank that plans or has math-workspace items, or a maths bank, needs the engine math core for mw-lint's FAIL
// rules. Missing: dispatch nothing (before B1 and on every later dispatch). The operator alone may override with
// KIT_ALLOW_NO_ENGINE="<why>" in the environment. Returns the STOPPED text, or null to go on.
function bankNeedsEngine(repoDir, bundleId) {
  const bdir = path.join(repoDir, 'courses', bundleId);
  const rd = (f) => { try { return readFileSync(path.join(bdir, f), 'utf8'); } catch { return ''; } };
  const plan = rd('BANK-PLAN.md');
  if (/math-workspace@/.test(plan)) return 'BANK-PLAN.md plans math-workspace items';
  const qd = path.join(bdir, 'questions', 'bank');
  try { if (readdirSync(qd).some((f) => f.endsWith('.json') && readFileSync(path.join(qd, f), 'utf8').includes('math-workspace'))) return 'questions/bank has math-workspace items'; } catch { /* none yet */ }
  const subj = (() => { for (const f of ['manifest.json', 'bundle.json']) { try { const j = JSON.parse(rd(f)); if (j && j.subject) return String(j.subject); } catch { /* none */ } } return (/^\W*Subject\W*:?\W*\s*([A-Za-z]+)/mi.exec(plan) || [])[1] || ''; })();
  return /^math/i.test(subj) ? `subject ${subj}` : null;
}
// P-115: B1 reads the chapter text from inside the bundle. Before the plan exists, every source named by BANK-NOTES.md (else
// source/) must be a file inside courses/<b>/; a path outside the bundle or a missing file stops the run with the fix.
// Returns the STOPPED text, or null to go on (also once BANK-PLAN.md exists: B1 is done).
export function bankSourceProblem(repoDir, bundleId) {
  const bdir = path.join(repoDir, 'courses', bundleId);
  if (existsSync(path.join(bdir, 'BANK-PLAN.md'))) return null;
  const notes = readBankNotes(bdir);
  const bad = [];
  if (notes && notes.sources.length) {
    for (const raw of notes.sources) {
      const abs = path.resolve(bdir, raw);
      const rel = path.relative(bdir, abs);
      if (rel.startsWith('..') || path.isAbsolute(rel)) bad.push(`${raw}: outside courses/${bundleId}/`);
      else if (!existsSync(abs)) bad.push(`${rel}: file not found`);
    }
  } else {
    let files = [];
    try { files = readdirSync(path.join(bdir, 'source')).filter((f) => /\.(txt|pdf)$/i.test(f)); } catch { /* no source/ */ }
    if (!files.length) bad.push('source/: no .txt or .pdf (there is no source/ folder, or it is empty)');
  }
  if (!bad.length) return null;
  return `${statusLine('STOPPED', `source-missing: ${bundleId} has no chapter source inside the bundle for B1 (${bad[0].slice(0, 120)})`)}
${bad.map((x) => `  ${x}`).join('\n')}
Fix (operator): copy the chapter into courses/${bundleId}/source/ (the PDF, and its text made with: pdftotext -layout <pdf> courses/${bundleId}/source/<name>.txt), and make the "- Source:" line of courses/${bundleId}/BANK-NOTES.md name only those files (bundle-relative, e.g. source/chapter_07.pdf, source/chapter_07.txt). Then run this command again. Nothing was dispatched.`;
}

export async function enginePreflight(repoDir, bundleId) {
  const why = bankNeedsEngine(repoDir, bundleId);
  if (!why) return null;
  const { loadMathCore } = await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'validators', 'mw-lint.mjs')).href);
  const r = await loadMathCore([]);
  if (r && r.M) return null;
  const allow = String(process.env.KIT_ALLOW_NO_ENGINE || '').trim();
  if (allow) { console.error(`note: engine math core not loaded (${why}); KIT_ALLOW_NO_ENGINE="${allow}" set by the operator: dispatching anyway`); return null; }
  return `${statusLine('STOPPED', `engine-missing: ${bundleId} needs the engine math core (${why}) and mw-lint cannot load it`)}
${(r && r.note) || 'engine math core not found'}
Fix (operator): export COAUTHOR_ENGINE=<coauthor checkout>   then run this command again. Nothing was dispatched.
Agents never pass --no-engine. Only the operator may override, for one shell: export KIT_ALLOW_NO_ENGINE="<why>"`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(HELP);
    return;
  }
  const repoDir = path.resolve(args.repo || process.cwd());
  const needRepo = () => {
    if (isCheckout(repoDir)) return true;
    console.error(`${repoDir} doesn't look like a content-repo-template checkout (missing AGENTS.md or courses/).`);
    process.exitCode = 1;
    return false;
  };
  const needBundle = ({ dispatch = false } = {}) => {
    const id = resolveBundleId(repoDir, args.bundle);
    if (id) {
      if (!existsSync(path.join(repoDir, 'courses', id))) {
        const bundles = listBundles(repoDir);
        const msg = `courses/${id}/ does not exist (${bundles.length ? `available bundles: ${bundles.join(', ')}` : 'no bundles under courses/ yet'}). Scaffold one first with tools/operator/start.mjs or fix --bundle.`;
        if (dispatch) console.log(`${statusLine('STOPPED', msg)}\n${msg}`);
        else console.error(msg);
        process.exitCode = 1;
        return null;
      }
      SCRATCH_BUNDLE = id;
      return id;
    }
    const bundles = listBundles(repoDir);
    if (dispatch) {
      const msg = bundles.length === 0
        ? 'No bundles under courses/ yet - scaffold one with tools/operator/start.mjs, then pass --bundle <id>.'
        : `Multiple bundles found - pass --bundle <id>: ${bundles.join(', ')}`;
      console.log(`${statusLine('STOPPED', msg)}\n${msg}`);
    } else if (bundles.length === 0) {
      console.error('No bundles under courses/ yet - scaffold one with tools/operator/start.mjs, then pass --bundle <id>.');
    } else {
      console.error('Multiple bundles found - pass --bundle <id>:');
      for (const b of bundles) console.error(`  ${b}`);
    }
    process.exitCode = 1;
    return null;
  };

  // --revise: one Revise: invocation per lesson for the bundle's accepted review notes (tools/operator/notes.mjs), as a pool block
  if (args.revise) {
    if (!needRepo()) return;
    const bundleId = needBundle(); if (!bundleId) return;
    import('../operator/lib/notes.mjs').then(({ dispatch }) => {
      const d = dispatch(path.join(repoDir, 'courses', bundleId), bundleId, { web: args.web });
      if (!d.length) { console.log('REVISE: no accepted review notes for this bundle.'); return; }
      // Reset per-scene check/layout/drive run caps in build/scratch/<bundle>/ so revise passes get a fresh budget.
      const scratchDir = scratchOf(repoDir, bundleId);
      if (existsSync(scratchDir)) {
        for (const f of readdirSync(scratchDir)) {
          if (/\.(check-runs|layout-runs|drive-runs)$/.test(f)) rmSync(path.join(scratchDir, f), { force: true });
        }
      }
      const sp = SPAWN[args.harness || 'claude-code'] || SPAWN['claude-code'];
      const conc = Math.min(args.concurrency || 4, d.length);
      console.log(`REVISE: ${d.length} unit(s), one per lesson\n===== PROMPT START =====\nDrive the ${d.length} revise units below to completion. ${sp.rolling === false ? `Run them in batches of ${conc}` : `Keep ${conc} subagent(s) alive at once as a rolling pool`} with ${sp.tool}. Per unit: pass the unit line verbatim as the prompt (set description to "revise <Scope>", e.g. "revise L01"). Different lessons touch different files; if two units name the same shared helper, run those two one after the other. A unit that fails twice: stop and tell me. After each report check that it names the files changed and the PASS lines of its checks. Do not run git. At the end give one summary: units done, flags.\n\nUNITS\n${d.map((x) => x.text).join('\n')}\n===== PROMPT END =====`);
    });
    return;
  }

  // ledger and parking: small commands the live session runs instead of remembering
  if (args.event) {
    const { kind, unit, text } = args.event;
    if (!needRepo()) return;
    if (!needBundle()) return;   // the ledger is per bundle (build/scratch/<bundle>/)
    if (!KINDS.includes(kind) || !unit) { console.error(`--event <kind> <unit> "<text>": kind is one of ${KINDS.join(' ')}, unit is a unit id or lesson/scene`); process.exitCode = 2; return; }
    // A3: a limit is classified first; a transient one (short rate limit) is logged as retry and does not pause
    const sig = kind === 'limit' ? await limitSignal({ repoDir, harness: args.harness || null, text: text || '' }) : null;
    const rec = appendEvent(repoDir, { kind: sig && sig.class === 'transient' ? 'retry' : kind, unit, text, harness: args.harness });
    console.log(`event ${rec.kind} ${rec.unit} #${rec.attempt} recorded`);
    if (sig && sig.class === 'transient') {
      console.log(`TRANSIENT: retry ${unit} later in this run (not before ${sig.resetsAt ? resetWords(sig.resetsAt) : 'a few minutes from now'})`);
    } else if (sig) {
      const p = writePause(repoDir, SCRATCH_BUNDLE, { reason: text || 'limit reached', ...(sig.resetsAt ? { resetAt: sig.resetsAt } : {}), unit, harness: args.harness || null, ledger: false });
      console.log(`PAUSED ${p.reason}\n${pauseMessage(p.resetAt)}`);
    }
    return;
  }
  // A2 steps: the lead's one command before each spawn and after each report; a hand pause
  if (args.begin || args.commit || args.claim || args.pause !== undefined) {
    if (!needRepo()) return;
    const bundleId = needBundle();
    if (!bundleId) return;
    if (args.begin) return doBegin(args, repoDir, bundleId);
    if (args.claim) return doClaim(args, repoDir, bundleId);
    if (args.commit) return doCommit(args, repoDir, bundleId);
    const resetAt = parseResetArg(args.reset);
    if (!args.pause || resetAt === null) { console.error('--pause "<reason>" [--reset <time>]  (time: ISO, 18:30, 6pm, "in 2 hours")'); process.exitCode = 2; return; }
    const p = writePause(repoDir, bundleId, { reason: args.pause, ...(resetAt !== undefined ? { resetAt } : {}), harness: args.harness || null });
    console.log(`PAUSED ${p.reason}\n${pauseMessage(p.resetAt)}`);
    return;
  }
  if (args.park !== undefined || args.unpark !== undefined) {
    if (!needRepo()) return;
    const bundleId = needBundle();
    if (!bundleId) return;
    const map = readParked(repoDir);
    const bankSpec = (x) => BANK_KEY_RE.test(String(x || ''));
    if (args.park && bankSpec(args.park.scene)) {
      const { scene: spec, reason } = args.park;
      const r = bankParkKeys(repoDir, bundleId, spec);
      if (r.error || !reason) { console.error(`--park <bank unit id> "<reason>": ${r.error || 'a reason is required'}`); process.exitCode = 2; return; }
      for (const k of r.keys) map[k] = { reason: String(reason).replace(/\s+/g, ' ').slice(0, 200), t: new Date().toISOString() };
      writeParked(repoDir, map);
      appendEvent(repoDir, { kind: 'park', unit: spec, text: reason, harness: args.harness });
      console.log(`parked ${r.keys.join(', ')}: not offered again${/^b2/.test(spec) ? '; B3 waits for parked questions' : ''} (listed by --bank --status and at COMPLETE). Clear with --unpark ${spec}`);
      for (const a of abandonParked(repoDir, bundleId, r.keys, args.harness)) console.log(`abandoned open step ${a}: rolled back once its files are quiet`);
      return;
    }
    if (args.unpark && bankSpec(args.unpark)) {
      const r = bankParkKeys(repoDir, bundleId, args.unpark);
      const keys = (r.keys || []).filter((k) => map[k]);
      if (r.error || !keys.length) { console.error(`--unpark: ${r.error || `${args.unpark} is not parked`}. Parked: ${Object.keys(map).join(', ') || 'none'}`); process.exitCode = 2; return; }
      for (const k of keys) delete map[k];
      writeParked(repoDir, map);
      appendEvent(repoDir, { kind: 'release', unit: args.unpark, text: 'unparked', harness: args.harness });
      console.log(`unparked ${keys.join(', ')}: offered again`);
      return;
    }
    if (args.park) {
      const { scene, reason } = args.park;
      if (!scene || !/^[\w.-]+\/[\w.-]+$/.test(scene) || !reason) { console.error('--park <lesson>/<scene> "<reason>"  (e.g. --park L02/RampScene "content filter 1301"; bank: --park b2:q-bank-004 "...")'); process.exitCode = 2; return; }
      if (!sceneKeyExists(repoDir, bundleId, scene)) { console.error(`--park: no scene ${scene} in ${bundleId} (look at courses/${bundleId}/simulations/<lesson>/<Scene>.stub.md)`); process.exitCode = 2; return; }
      map[scene] = { reason: String(reason).replace(/\s+/g, ' ').slice(0, 200), t: new Date().toISOString() };
      writeParked(repoDir, map);
      appendEvent(repoDir, { kind: 'park', unit: scene, text: reason, harness: args.harness });
      console.log(`parked ${scene}: it is not offered again (listed by --status and at COMPLETE). Clear with --unpark ${scene}`);
      for (const a of abandonParked(repoDir, bundleId, [scene], args.harness)) console.log(`abandoned open step ${a}: rolled back once its files are quiet`);
    } else {
      const key = args.unpark;
      if (!key || !map[key]) { console.error(`--unpark: ${key || '(nothing)'} is not parked. Parked: ${Object.keys(map).join(', ') || 'none'}`); process.exitCode = 2; return; }
      delete map[key];
      writeParked(repoDir, map);
      appendEvent(repoDir, { kind: 'release', unit: key, text: 'unparked', harness: args.harness });
      console.log(`unparked ${key}: it is offered again if its note allows`);
    }
    return;
  }

  let onlyInfo;
  try { onlyInfo = parseOnly(args.only, args.bank); } catch (e) { console.error(String(e.message)); process.exitCode = 2; return; }

  if (args.status) {
    if (!needRepo()) return;
    const bundleId = needBundle();
    if (!bundleId) return;
    setParked(readParked(repoDir) && Object.fromEntries(Object.entries(readParked(repoDir)).map(([k, v]) => [k, v.reason])));
    setActivePart(args.part);
    console.log(statusReport(repoDir, bundleId, args, onlyInfo.tags));
    return;
  }

  if (!args.harness || !HARNESSES.includes(args.harness)) {
    console.error(`--harness must be one of: ${HARNESSES.join(', ')}`);
    process.exitCode = 1;
    return;
  }
  if (!needRepo()) return;
  const bundleId = needBundle({ dispatch: true });
  if (!bundleId) return;

  if (args.bank) {
    const sp0 = bankSourceProblem(repoDir, bundleId);
    if (sp0) { console.log(sp0); return; }
    const pf = await enginePreflight(repoDir, bundleId);
    if (pf) { console.log(pf); return; }
  }
  const track = args.bank ? 'bank' : 'lesson';
  const runId = makeRunId();
  writeLastRun(repoDir, track, process.argv.slice(2), runId);
  const pc = await pauseCheck({ repoDir, bundleId, harness: args.harness, read: false });
  if (!pc.go) {
    console.log(`${statusLine('PAUSED', `${pc.reason.slice(0, 160)}; resets around ${pc.resetAt ? resetWords(pc.resetAt) : 'unknown'}`)}\n${pc.message}`);
    return;
  }
  // light recover: roll back gone steps, release quiet owned scenes (--force-rebuild / --force-scene: those count as gone now)
  const rec = recover(repoDir, bundleId, { light: true, bankOnly: !!args.bank, force: args.forceRebuild || null });
  const result = currentResult(args, repoDir, bundleId);
  const withheld = annotateBlocked(repoDir, bundleId, result, rec);
  // P-083 cache-friendly spawns: a B2 / B2-verify unit's prompt stops at "Bundle: <b>." and the agent claims its unit
  if (args.bank && !args.noClaim) for (const u of result.units || []) claimSplit(u, bundleId, runId);
  // one line per unit stays one line: subject pack / look override / owned source (nothing for a default bundle)
  for (const u of result.units || []) {
    if (typeof u.prompt !== 'string') continue;
    const notes = bundleNotes(repoDir, bundleId, u.prompt).replace(/\n/g, ' ');
    if (notes) u.prompt = `${u.prompt} ${notes}`;
  }
  // async only (a live mode is off here): the two Interactive lines, kept on one line like the notes
  for (const u of result.units || []) if (typeof u.prompt === 'string') u.prompt = withInteractive(repoDir, bundleId, u.prompt).replace(/\n/g, ' ');
  result.track = result.track || (args.bank ? 'bank' : 'lesson');

  const rerun = `${args.concurrency !== 10 ? ` --concurrency ${args.concurrency}` : ''}${args.order !== 'breadth' ? ` --order ${args.order}` : ''}${args.part ? ` --part ${args.part}` : ''}${args.only ? ` --only ${args.only}` : ''}${args.auto ? ' --auto' : ''}${args.splitLook === false ? ' --no-split-look' : ''}${args.onePass ? ' --one-pass' : ''}${args.noCalibrationImages ? ' --no-calibration-images' : ''}${args.web ? ' --web' : ''}${args.interactiveAsync ? ' --interactive-async' : ''}${args.review === 'manual' ? ' --review manual' : ''}${args.lessons ? ` --lessons ${args.lessons}` : ''}${args.shard ? ` --shard ${args.shard}` : ''}${args.bundledDocs === false ? ' --no-bundled-docs' : ''}${args.scenesPerAgent !== DEFAULT_SCENES_PER_AGENT ? ` --scenes-per-agent ${args.scenesPerAgent === Infinity ? 'lesson' : args.scenesPerAgent}` : ''}${['sanity', 'verify', 'look'].map((k) => (args.passBatch?.[k] > 1 ? ` --${k}-per-agent ${args.passBatch[k] === Infinity ? 'lesson' : args.passBatch[k]}` : '')).join('')}${args.limit ? ` --limit ${args.limit}` : ''}${args.bank && args.bankBatchSize !== 15 ? ` --bank-batch-size ${args.bankBatchSize}` : ''}`;
  const promptFile = path.join(scratchDir(repoDir), `orchestrate-prompt-${onlyInfo.label}.md`);
  // What light recover did, and what is not offered (still running elsewhere, still changing, waiting): for the operator, above the prompt.
  const recNote = rec.lines.length ? `(For you, not part of the prompt) recover: ${rec.lines.join('; ')}` : '';
  const stuck = (result.blocked || []).filter((x) => x.status !== 'parked');
  const stuckNote = (result.units || []).length && stuck.length
    ? `(For you, not part of the prompt) ${stuck.length} unit(s) are NOT offered:\n${stuck.map((b) => `  ${b.id || b.scene || JSON.stringify(b)}: ${b.reason || ''}`).join('\n')}${withheld.length || stuck.some((b) => b.after) ? '\nNothing is lost; a later dispatch (or continue) offers them once they finish or are rolled back.' : ''}`
    : '';
  const header = [`(Print this whole output; do not pipe it through head or tail. The prompt alone, without these notes or the markers, is also in ${promptFile}.)`, recNote, stuckNote].filter(Boolean).join('\n');
  const { text: block, body, checks, units: shown } = renderBlock(args.harness, result, args.limit, rerun, args.concurrency, { only: onlyInfo.tags, label: onlyInfo.label, auto: !!args.auto, header, runId });
  if (shown && shown.length) rememberUnits(repoDir, shown);
  const quality = result.track === 'bank' && body === undefined && /^ORCH-STATUS: COMPLETE/.test(block) && ['done', 'b3-blocked', 'b5'].includes(result.stage) ? `\n${bankQuality(repoDir, bundleId)}` : '';
  const opLine = result.track === 'bank' && body === undefined && /^ORCH-STATUS: COMPLETE/.test(block) ? operatorLine(repoDir) : null;
  console.log(body === undefined ? `${block.trimEnd()}${quality}${opLine ? `\n${opLine}` : ''}${recNote ? `\n${recNote}` : ''}` : block.trimEnd());
  if (result.track === 'bank') { trackBankUnits(repoDir, bundleId, result, shown || [], args.harness); try { writeBankRun(repoDir, bundleId); } catch { /* metrics never block a dispatch */ } }
  // the file holds the prompt only: no ORCH-STATUS line, no markers, no operator notes
  writeScratchFile(repoDir, onlyInfo.label, body === undefined ? block : body, checks);
}

main().catch((e) => { console.error(e && e.stack ? e.stack : String(e)); process.exitCode = 1; });
