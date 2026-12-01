# The 5 eval tasks (2026-12-01)

Real features from past Rowboat sessions, for the whole-Xtron test (design §5). They replace the 20 small bugs, which were too easy to show a token or time difference (kept in `archive/easy-bugs/`). Xtron and its learner must never read this file or the hidden tests. The agent-facing texts are in `eval/tasks/`.

| # | Task | Commit | Session | Graded tests that fail before | All tests in those files |
|---|---|---|---|---|---|
| 1 | Admin controls | `7a4c04c99` | `d8abc8b3` | 19 | 49 |
| 2 | Personal agents | `6cddeff7d` | `b70cbd11` | 8 | 30 |
| 3 | Replies without a mention | `76ca53a24` | `b70cbd11` | 5 | 89 |
| 4 | Switch an agent's type | `85e414816` | `b70cbd11` | 5 | 32 |
| 5 | Delete any agent you made | `2e58b6d75` | `55ee8b10` | 4 | 8 |

## Grading

- **Only Harbor's server tests** from the real commit. `policy.test.ts` is left out (it needs invented function names), and so are the app's UI tests.
- **Solved** means every graded test passes, and the rest of Harbor's server suite (without `policy.test.ts`) still passes.
- **Each try starts** from the commit's parent, with no later git history and no internet.

## Checks done

On this Mac with Node 24, and again in Docker (Linux, no network) on 2026-12-01, with the same results. Throwaway scripts and raw Docker results are in `~/.harness/eval-check/`:

- 5 runs before each change failed on the same tests; 5 runs after all passed.
- The whole server suite (683 to 876 tests) passed twice after each change, and once before it in Docker.
- **Test strength:** putting one changed source file back at a time was caught, except: `kernel.ts`, `store.ts` (1); `migrations.ts`, `service.ts` (2); `questions.ts` (3); `store.ts` (4); `runtimes.ts` (5). Some may be only types or plumbing; not looked into. For `runtimes.ts`, the Maritime part of task 5 (don't also post the failure as an answer) is not tested.

## Limits

- **Plain Pi solved all 5 at medium on its first try,** so the tasks can't show more solved, only lower cost, tokens and time. Variation between tries is not measured.
- Tasks 2, 3 and 4 come from one session, and 4 builds on 2.
- 5 tasks can show a large difference in tokens or time, not a small one.
- These sessions are not the ones with the most errors.

## Keeping it fair

- Sessions `d8abc8b3`, `b70cbd11` and `55ee8b10` (about 17% of recorded tool calls) are excluded from learning, with their subagent files.
- Other sessions may mention these changes, for example in git history. Mentions are removed before learning. **Not done yet.**
- Docs in the repo at each starting commit may mention planned features; both sides see the same ones.

## Reserves

Agent description and personality (`3df379d08`) and renaming an agent (`02c8e18a8`), both from session `d4798ddf`; using them removes about 18% more of the learning data. Account deletion (`5a0031235`, session `9e2b4ceb`) removes about 23% more.

## How a try runs (set up 2026-12-01, rehearsed with a fake model only)

Throwaway scripts in `~/.harness/eval-run/`; `try.py` refuses a real run without `--go-real`.

- **Agent container:** plain Pi 1.6.1, Opus 5.5, thinking `high`, old code as one git commit, no internet, no API key, 60-minute limit.
- **Proxy container:** the only way out. It holds the key in memory, allows only Opus 5.5 messages, blocks web tools, and cuts off at a spend cap ($5 by default). It shrinks or refuses a request that could pass the cap, so a try can stop a little early. Costs are computed from the API's token counts; the Anthropic console is the final word.
- **Grading container:** no network. Takes only the agent's `src` changes in protocol and server, puts the real tests back, and runs the whole server suite.
- **Checked:** GitHub unreachable from the agent, other endpoints refused, the cap refuses requests, an unchanged solution scores 0/8, and the real change scores 8/8 for task 2.

## Results so far

| Date | Task | Harness | Solved | Cost | Agent time | Calls | Output tokens | Cache read | Cache write |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-01 | 2 | Plain Pi 1.6.1, Opus 5.5 high | Yes, 8/8, nothing else broken | $1.68 (from token counts) | 7.9 min | 35 | 25,478 | 2,737,970 | 125,333 |

Cost split: 30% output, 33% cache reads, 37% cache writes.

### Baseline, try 1: plain Pi 1.6.1, Opus 5.5, medium (2026-12-01)

| Task | Solved | Hidden tests | Cost | Calls | Agent time |
|---|---|---|---|---|---|
| 1 | Yes | 19/19 | $4.72 | 78 | 17 min |
| 2 | Yes | 8/8 | $1.15 | 37 | 5 min |
| 3 | Yes | 5/5 | $2.41 | 55 | 15 min |
| 4 | Yes | 5/5 | $0.90 | 34 | 26 min |
| 5 | Yes | 4/4 | $1.97 | 55 | 33 min |
| **Total** | **5 of 5** | | **$11.15** | 259 | |

- **Cost split:** 45% cache reads, 29% cache writes, 26% output. 53 to 73% of tool output came in chunks over 8,000 characters.
- **Not clean:** with Docker at 8 cores and 5 GB per container, the agents' test runs were killed for lack of memory, so costs and times are inflated. Two ran at once. Rerun cleanly before comparing.
- **Grading:** with 4 cores and 7 GB, alone, no memory kills. Under heavy Mac load, known-good code and task 1 failed on test timeouts; both passed when rerun on a quieter Mac. Check the Mac is idle and grade a known-good change first.
- **Spent besides this:** $14.23 on high-effort tries (task 2 finished; tasks 1 and 3 were stopped).
