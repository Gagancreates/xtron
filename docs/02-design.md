# Xtron design (draft)

**Status:** first draft from discussion on 2026-11-24. Nothing is built.

## The bet

The harness learns, not the model: weights are never touched. For each repo it adds knowledge, tools and hooks, keeps only what the evaluator approves, and re-tests everything when the model changes. The evaluator is built first and is the one part that can't change itself.

## 1. How it attaches to a repo

- **One global Pi extension,** installed once in `~/.pi/agent/extensions/`. Running `pi` in any repo loads it.
- **It recognises the repo** by its git remote, falling back to the root path.
- **It loads that repo's learnings** from `~/.harness/repos/<repo-id>/`. This folder is its own git repo, so every change can be reviewed and rolled back.
- **Three layers:**
  - **Global:** lessons that held in two or more repos.
  - **Per repo:** the default; most learning lives here.
  - **Team (optional):** exported into the repo's `.pi/` to share.
- **Promotion:** a lesson starts in one repo. If it shows up and passes the gate in a second repo, it moves to global.
- **Why learnings live outside the repo:**
  - your repos stay clean;
  - the grader stays separate;
  - Pi only loads in-repo `.pi/` files after you trust the folder.

## 2. What can change

| Level | What | Examples | Gate | Who approves |
|---|---|---|---|---|
| 1 | Knowledge | Repo facts, skills, prompt rules | Light | Auto |
| 2 | Settings | Compaction threshold, model per subtask, reasoning effort, active tools | Light | Auto |
| 3 | Tools | `run_tests` with setup, `setup_db` | Medium | You |
| 4 | Hooks | Trim noisy output, rewrite bad commands, block dangerous ones, check before finishing | Strict | You |
| 5 | Extension code | Loop policy, context strategy, verification flow | Strictest | You |

- **Never changes:** Pi core (version pinned), the evaluator, the gate, and the logger.
- **Prefer something the agent runs over something it reads.** A recurring fix becomes a tool or a hook, not a note.

## 3. Past mistakes

- **Always log every failure.** The log is raw material for the eval suite; the agent doesn't read it.
- **Make a lesson visible to the agent only if all three hold:**
  - a fresh model wouldn't rediscover it in a turn or two;
  - it has come up at least twice;
  - it passes the gate.
- **Evidence for caution:**
  - 11 of 12 memory systems didn't beat having no memory (VibeMemBench);
  - self-written lessons scored −1.3 points (SkillsBench);
  - the Xu models never chose to add memory.

## 4. The learning cycle: rewriting happens after the session

Nothing changes while you work, because a mid-session change breaks the prompt cache and is risky. The cycle:

```mermaid
flowchart LR
    S[Session] -->|logger records signals| E[Session ends]
    E -->|flag if failure signals| Q[Learning queue]
    Q -->|batch: N flagged or nightly| L[Learner proposes 1 small change]
    L -->|git branch| G[Evaluator runs gate]
    G -->|fail| X[Discard + record as rejected]
    G -->|pass, level 1-2| M[Auto-merge]
    G -->|pass, level 3-5| R[You review + merge]
    M --> N[Next session loads it at startup]
    R --> N
```

1. **During the session:** the logger extension records signals and changes nothing. Signals:
   - test or build failures;
   - repeated tool errors and failed edits;
   - retries;
   - your corrections and interruptions;
   - runs that end without an edit;
   - turns and tokens used.
2. **At session end** (`session_shutdown`):
   - the logger writes a summary record;
   - it flags the session if the signals show a failure or a costly struggle;
   - this is cheap and deterministic, with no model call.
3. **Learner,** a separate background run outside your session, in a container:
   - **When:** after N flagged sessions or nightly.
   - **Who:** the same model you use reads the raw logs of the flagged sessions and proposes **one small change**.
   - **Limits:** it has a line budget, and it may not re-propose a change that was already rejected.
   - **Output:** the change is written to a branch in the learnings repo.
4. **Evaluator** runs the gate (see §5) outside the container.
5. **Result:**
   - **Fail:** the change is discarded and recorded as rejected.
   - **Pass, level 1–2:** merged automatically.
   - **Pass, level 3–5:** waits for your review.
6. **Next session** loads the merged learnings at startup.

## 5. Evaluation

**Where tasks come from,** best first:
1. **Past commits and PRs:** undo a commit that added tests; its message is the task; its tests are the check.
2. **Replayed failures:** a flagged session, re-run from the same commit.
3. **Planted bugs:** break the code so tests fail, then ask for a fix.
4. **A fixed public set** of about 20 tasks that never changes, to catch overfitting to one repo.

**How a run works:**
- Pi runs headless (`pi -p --mode json`) in a container; the grader runs outside it and the agent can't see or edit it.
- Each task runs 3 times.
- The unchanged harness is run several times first, to measure the noise.
- Each run records pass or fail, tokens, time and turns.
- The old and new harness are compared on the same tasks.

**A change passes only if all three hold:**
1. The failure that prompted it now passes, in at least 2 of 3 runs.
2. The rest of the suite doesn't drop by more than the noise.
3. Tokens and time per solved task don't go up.

**Cadence:**
- A quick check on each change.
- A full run weekly, about $30–70 at roughly $0.50 per task.
- A held-out set that never drives decisions, used only for honest progress reports.

**Reuse first:** study Pi's `packages/evals`, which already runs tasks in Docker with and without a change and reports the difference.

## 6. Model independence

- **Lessons are stored in forms any model can use:**
  - facts are plain text;
  - tools are scripts with a command-line interface;
  - checks are tests.
- **Every lesson records which model it was tested with.**
- **On a model change,** re-run the eval with each lesson on and off, and drop those that no longer help. A planning tool gave a weak model +11.6 points and a strong one −2.0.
- **Prefer knowledge to hand-holding:**
  - facts and tools keep working with better models;
  - behaviour rules like "always plan first" expire unless re-tested.
- **The learner is the model you use,** so a better model makes better proposals. In the Xu paper, strong models improved their harness and the weak one damaged its own.
- **Keep the core small.** The lasting assets are the evaluator and the failure log; everything else should be easy to remove.

## 7. First target repo: rowboatlabs/rowboat (2026-11-30)

Surveyed read-only at `origin/main` `60ab20deb`. No tests were run.

| What | Count |
|---|---|
| Non-merge commits, last 6 months | 1,014 |
| Commits changing both source and tests | 470 |
| Of those, small (5 or fewer source files, 200 or fewer source lines) | 170 |
| Small ones whose message looks like a fix | 82 |
| Claude sessions run in Rowboat with a full transcript left | 38 (23 edited files) |
| Rowboat Claude sessions in prompt history since June (prompts only) | 81 (2,412 prompts) |
| Codex sessions run in Rowboat | 3 |

- **Decided:** Rowboat is the first repo, and past sessions are used as well as past commits.
- **Past sessions show what goes wrong** (tool errors, interruptions, corrections). **Past commits supply tasks with a test to check.** A session becomes an eval task when it can be tied to a commit with tests.
- **Transcripts backed up (2026-11-30):** 38 Claude sessions with real content, plus their subagent and tool files (234 files, 309 MB), copied to `~/.harness/transcripts/rowboat/`, local and readable only by you. Kept if run in Rowboat with a real prompt, a reply and at least 2 tool calls. It is a one-time copy: later sessions are not included, and they may contain secrets, so keep this folder out of git.
- **Test runner:** Vitest, run in CI for `apps/x` and `apps/harbor`, plus typecheck.
- **Proposed pass check:** hidden tests from past commits decide the gate. Your corrections and later reverts only flag sessions; they never decide a pass.
- **A commit becomes a task only if** its tests fail on the parent commit and pass on the real fix, repeatedly. The 170 are candidates until that is run.
- **Start in** `apps/x/packages/core` and `apps/harbor/packages/server`: less UI and likely faster to run than the renderer. To confirm when run.
- **Split by date:** older commits for tuning, the newest for the held-out set.
- **Hide the answer:** give the agent a snapshot with no later git history and no network access to GitHub, since the repo is public.
- **Task wording:** commit messages can give away the fix, so prompts need rewriting as symptoms.
- **Planted bugs:** SWE-smith is Python-only, so TypeScript needs a different mutation tool.

## Decided (2026-11-30)

- **First model:** Claude Opus 5.5, for both coding and learning. The harness stays model independent.
- **Budget:** about $100 per month for eval and learner runs, so full runs are not weekly (§5) until real cost is measured.
- **Sandbox:** Docker.

## Open questions

- **Confirm the pass check** proposed in §7.
- **How many of the 170 candidates survive** the fail-before, pass-after check?
- **The learner's trigger:** a fixed N, nightly, or manual at first?
- **Size limits:** maximum always-loaded lines, skills per task, and a pruning rule for unused lessons.
- **Pi version to pin,** and how thin the adapter layer is so OpenCode stays a fallback.
