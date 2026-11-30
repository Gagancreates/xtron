# Xtron design (draft)

**Status:** draft; evaluation, approval and test plan reworked after discussion on 2026-11-30. Nothing is built.

## The bet

The harness learns, not the model: weights are never touched. For each repo it adds knowledge, tools and hooks, keeps only what helps in real work, and re-tries everything when the model changes. Checking a change must cost the user almost nothing. The code that decides what to keep can't change itself.

## 1. How it attaches to a repo

- **One global Pi extension,** installed once in `~/.pi/agent/extensions/`. Running `pi` in any repo loads it.
- **It recognises the repo** by its git remote, falling back to the root path.
- **It loads that repo's learnings** from `~/.harness/repos/<repo-id>/`. This folder is its own git repo, so every change can be reviewed and rolled back.
- **Three layers:**
  - **Global:** lessons that held in two or more repos.
  - **Per repo:** the default; most learning lives here.
  - **Team (optional):** exported into the repo's `.pi/` to share.
- **Promotion:** a lesson starts in one repo. If it shows up and passes its trial in a second repo, it moves to global.
- **Why learnings live outside the repo:**
  - your repos stay clean;
  - the deciding code stays separate;
  - Pi only loads in-repo `.pi/` files after you trust the folder.

## 2. What can change

| Level | What | Examples | Extra safeguards |
|---|---|---|---|
| 1 | Knowledge | Repo facts, skills, prompt rules | None |
| 2 | Settings | Compaction threshold, model per subtask, reasoning effort, active tools | None |
| 3 | Tools | `run_tests` with setup, `setup_db` | Sandbox test, limited access |
| 4 | Hooks | Trim noisy output, rewrite bad commands, block dangerous ones | Sandbox test, limited access |
| 5 | Extension code | Loop policy, context strategy, verification flow | Sandbox test, must start and run a session cleanly, previous version kept for auto-undo |

- **No human approval.** Xtron decides by itself, with automatic safeguards:
  - new code runs in an isolated sandbox before it is used;
  - learned tools can only touch the repo, with no network or secrets by default;
  - a backup of the repo is made before such a tool runs;
  - a change that causes errors or makes things worse is removed automatically;
  - every change is listed, and the user can undo any of them but never has to.
- **Accepted risk:** AI-written code runs unread, and could still damage files in the repo.
- **Never changes:** Pi core (version pinned), the safety rules, the logger, and the code that decides what to keep.
- **Prefer something the agent runs over something it reads.** A recurring fix becomes a tool or a hook, not a note.

## 3. Past mistakes

- **Always log every failure.** The log is raw material for the learner and the log check; the agent doesn't read it.
- **Make a lesson visible to the agent only if all three hold:**
  - a fresh model wouldn't rediscover it in a turn or two;
  - it has come up at least twice;
  - it passes its trial.
- **Evidence for caution:**
  - 11 of 12 memory systems didn't beat having no memory (VibeMemBench);
  - self-written lessons scored −1.3 points (SkillsBench);
  - the Xu models never chose to add memory.

## 4. The learning cycle: rewriting happens after the session

Nothing changes while you work, because a mid-session change breaks the prompt cache and is risky. The cycle:

```mermaid
flowchart LR
    S[Work sessions] -->|logger records signals| R[Same struggle 2+ times]
    R -->|one small AI call| P[Propose 1 small change]
    P --> L[Quick log check]
    L -->|would not help| X[Drop + record as rejected]
    L -->|would help| B[Sandbox test if code]
    B -->|fails| X
    B -->|passes| T[Trial: on in some sessions, off in others]
    T -->|clearly better| K[Keep]
    T -->|worse or still unclear| X
    K --> S
```

1. **During the session:** the logger records signals and changes nothing. Signals: test or build failures, repeated tool errors and failed edits, retries, your corrections and interruptions, runs that end without an edit, and tokens, turns and time.
2. **At session end** (`session_shutdown`): a summary record is written and struggles are counted. No model call.
3. **Propose:** once a struggle has shown up at least twice, one request goes to the model you already use, with only the relevant log parts. It returns one small change, within a line budget, and may not repeat a rejected one. A monthly cap limits these calls.
4. **Check and trial:** see §5.
5. **Next session** loads the kept changes at startup.

## 5. Evaluation

Two separate checks:

| Check | Who | Uses | Extra AI cost |
|---|---|---|---|
| Quick log check | Every user | Past sessions | None |
| On/off trial | Every user | Future sessions | None |
| Whole-Xtron test | Only us, occasionally | Old bug fixes | Yes |

### For every change (all users)

- **Quick log check:** a script counts how often the struggle happened and how many tokens it wasted. Where safe, it runs the new tool on the old cases. If the change wouldn't have helped, drop it.
- **Trial:** the change is on in some sessions and off in others, during normal work. A script compares only what it was meant to fix (tokens, errors, time), plus the tokens the change itself adds.
- **Length:** 10 sessions that face the struggle, 5 on and 5 off. Clearly better: keep. Clearly worse: remove at once. Unclear: go to 20, then remove. These numbers are starting guesses.
- **At most 2–3 trials at once,** each switched on or off separately.
- **Known limits:** sessions differ, so it is slower and misses small or side effects. Kept changes keep being watched and are removed if they stop helping.

### Whole-Xtron test (ours only)

Does Xtron, after learning on Rowboat, beat plain Pi?

1. **Pick 20 old bug fixes** with reliable tests (§7).
2. **Try 2 bugs first** to measure the real price.
3. **Starting score:** plain Pi writes fixes for all 20, 3 tries each (about $30 at an unmeasured $0.50 per try).
4. **Learn from the past:** Xtron proposes changes from the 38 past sessions; weak ones are dropped by the log check.
5. **Use it for 1 week** on Rowboat, 2–3 sessions a day, trialling the 2–3 most common struggles. Extend a few days if unclear; what stays unclear is left out.
6. **Freeze Xtron.**
7. **Final score:** Xtron, same model, Pi version and 20 bugs, 3 tries each (about $30).
8. **Compare** bugs solved, and average tokens and time per solved bug. A gain counts only if it is larger than the run-to-run variation.

- **Xtron works if** tokens or time clearly drop and it solves about as many bugs or more.
- **Cost:** about $60 plus the learner; hard stop at $75. No more than 20 bugs.
- **The 20 bugs never decide which changes to keep,** so no separate held-out set is needed.
- **Fairness:** sessions where any of the 20 bugs was fixed are excluded from learning.
- **How a try runs:** Pi headless (`pi -p --mode json`) in Docker; hidden tests run outside it, and the agent can't see them. Study Pi's `packages/evals` before building this.

## 6. Model independence

- **Lessons are stored in forms any model can use:**
  - facts are plain text;
  - tools are scripts with a command-line interface;
  - checks are tests.
- **Every change records which model it was trialled with.**
- **On a model change,** put kept changes back on trial, and drop those that no longer help. A planning tool gave a weak model +11.6 points and a strong one −2.0.
- **Prefer knowledge to hand-holding:**
  - facts and tools keep working with better models;
  - behaviour rules like "always plan first" expire unless re-tested.
- **The learner is the model you use,** so a better model makes better proposals. In the Xu paper, strong models improved their harness and the weak one damaged its own.
- **Keep the core small.** The lasting assets are the failure log and the trial code; everything else should be easy to remove.

## 7. First target repo: rowboatlabs/rowboat (2026-11-30)

Surveyed at `origin/main` `60ab20deb`. Your Rowboat folder was only read.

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
- **Past sessions show what goes wrong** (tool errors, interruptions, corrections). **Past commits supply the 20 bugs for the whole-Xtron test.**
- **Transcripts backed up (2026-11-30):** 38 Claude sessions with real content, plus their subagent and tool files (234 files, 309 MB), copied to `~/.harness/transcripts/rowboat/`, local and readable only by you. Kept if run in Rowboat with a real prompt, a reply and at least 2 tool calls. It is a one-time copy: later sessions are not included, and they may contain secrets, so keep this folder out of git.
- **Test runner:** Vitest, run in CI for `apps/x` and `apps/harbor`, plus typecheck.
- **Pass check:** hidden tests from past commits decide whether a bug is solved.
- **A commit becomes a task only if** its tests fail on the parent commit and pass on the real fix, repeatedly. The 170 are candidates until that is run.
- **Start in** `apps/x/packages/core` and `apps/harbor/packages/server`: less UI and likely faster to run than the renderer. To confirm when run.
- **How the 20 are picked,** from about 40 small fixes found by filter (July to November, after Opus 5.5's June 2026 knowledge cutoff):
  1. the test fails every time before the fix and passes every time after;
  2. it fails because of the bug, not because of setup;
  3. a different correct fix would also pass;
  4. it can be described without giving away the fix;
  5. at most 2 per feature, with a mix of core and Harbor.
- **Hide the answer:** give the agent a snapshot with no later git history and no network access to GitHub, since the repo is public.
- **First check (2026-11-30), 10 hand-picked fixes, 3 runs before and 3 after:**
  - All 10 failed before the fix, with the same tests failing each time. 9 passed after it in every run.
  - 1 (`a6c8383cb`) is flaky: temp-folder cleanup fails at random (`ENOTEMPTY`), 2 of 23 runs after the fix. Drop or repair it.
  - At least 4 need wording that states what the test expects: `a6c8383cb` (exact error text), `9e333af8b` (cancel reason), `fb8afd16b` (an outside API default), `bc977f45a` (a setting name).
  - Run on this Mac with Node 24, not Docker. Not a random sample, so it does not give a rate for all 170.
  - Each target test run took 0.4 to 18 s; setup took 1 to 89 s.
- **Task wording:** commit messages can give away the fix, so prompts need rewriting as symptoms.

## Decided (2026-11-30)

- **First model:** Claude Opus 5.5, for both coding and learning. The harness stays model independent.
- **Budget:** well under $100; the whole-Xtron test stops at $75.
- **No per-change paid test** and **no human approval.**
- **First test period:** 1 week, 2–3 sessions a day.
- **Sandbox:** Docker.

## Open questions

- **Which 20 bugs?** 10 of about 40 candidates checked so far; 9 were clean.
- **Real cost per try and per proposal.** Nothing has been measured.
- **What counts as "clearly better"** in a trial?
- **Docker** is not installed on this Mac yet.
- **The monthly cap** on proposal calls.
- **Size limits:** maximum always-loaded lines, skills per task, and a pruning rule for unused lessons.
- **Pi version to pin,** and how thin the adapter layer is so OpenCode stays a fallback.
