# Paper: Multi-Task Self-Evolving Harnesses with the Agent as Its Own Optimizer

- **Author:** Qiankai Xu (independent researcher)
- **Paper:** [arXiv 2609.38372 v2](https://arxiv.org/html/2609.38372v2), 12 Nov 2026
- **Code:** [xqkkk/self-evolving-harness](https://github.com/xqkkk/self-evolving-harness)
- **Read:** about the first 100k of the page's 136k characters. Appendices C–H were only partly visible.

## In one line

One model both solves tasks and rewrites its own harness code, starting from a 49-line bash-only agent. Strong models reach about the level of Codex or Claude Code; a weak model breaks its own harness.

## How it works

- **Same model, two jobs.** One frozen model is the solver and the proposer, both running on the current harness version.
- **No middleman.** The proposer reads raw run logs (trajectories, scores, grader output) and edits the harness code directly. Nothing summarises or filters the logs in between.
- **Seed agent:** 49 lines of Python, a short prompt and a bash tool. No output truncation, timeouts, compaction or error recovery.
- **Edits:** any part of the harness can change. The prompt says the goal is to generalise to unseen tasks.
- **Framed as training:**

  | Training idea | In this paper |
  |---|---|
  | Parameters | Harness code |
  | Loss | Grader score |
  | Learning rate | Cap on new lines per round (cosine 500 → 100) |
  | Optimizer state | Free-text evolution notes |
  | Replay | Re-running past successful tasks |

- **Stage 1:** 5 rounds, each with 60 fresh tasks (12 from each of 5 benchmarks), none reused.
- **Stage 2:** 2 rounds on a new domain (Claw-Eval), with 20 old successful tasks mixed in.
- **What gets accepted:** any change that passes basic engineering checks (stays in the harness, within the line budget, runs end to end on a mock model). **It does not check whether the score went up.**

## Results

**Held-out tasks, average of 5 benchmarks:**

| Model | Seed | Production harness | Evolved | Change vs seed |
|---|---|---|---|---|
| GPT-5.6 Sol | 55.7 | 59.6 (Codex) | 60.6 | +5.0 |
| GLM-5.3 | 53.8 | 58.9 (Claude Code) | 59.0 | +5.3 |
| GLM-5.3-Flash | 53.2 | 54.3 (Claude Code) | 55.1 | +1.9 (CI includes 0) |
| GPT-5.6 Luna | 46.5 | 54.8 (Codex) | **37.2** | **−9.2** |

- **Stable across runs:** three repeats for GPT-5.6 Sol landed within 0.4 points of each other.
- **Unseen benchmarks** (GPT-5.6 Sol only): +12.5 overall. Almost all of it is one benchmark, BrowseComp-Plus (34 → 90); the other four averaged +1.6, with a confidence interval that includes zero.
- **New domain (Stage 2):** +2.5 to +2.8 over round 5, slightly above Codex and Claude Code. The clear gains are on multimodal tasks only.
- **Cost and token figures:** not reported in the part I read.

## What the agents invented

- **Common to all four models within 2 rounds:** output truncation, command timeouts, history compaction.
- **Other inventions:**
  - a "check before finishing" step (3 models);
  - retries and time awareness (the GLM models);
  - review in a fresh context (GPT-5.6 Sol only);
  - an image-viewing tool (GLM-5.3-Flash, Stage 2).
- **Never invented:** skills, memory or subagents, even though the prompt suggested them.
- **Errors fixed vs not:** harness-level errors (e.g. context overflow) fell to production levels; wrong answers fell much less.

## Limitations (from the paper)

- Only 4 models, and only one model was repeated and tested on unseen benchmarks.
- Only one new domain in Stage 2.
- Several results have confidence intervals that include zero.
- Changes are accepted without checking scores, so weaker models can damage their harness.
- The variety of edits narrows over the rounds.

## What it means for this project

- **It confirms the ceiling.** Evolving from almost nothing reaches what production harnesses already do, not beyond. Pi already has truncation, timeouts and compaction, so starting from Pi leaves less to gain.
- **It confirms the need for a gate.** Without a score check, the weaker model made itself worse. Our rule ("the suite still passes and the motivating failure is fixed") would have caught that.
- **It confirms the model-strength effect.** Strong models gain and weak ones regress, matching Live-SWE-agent and "Harness Updating Is Not Harness Benefit".
- **Worth borrowing:**
  - a per-round line budget as a "learning rate";
  - replaying past successes, which works as a regression suite;
  - the same model reading raw logs, with no summariser;
  - training on several task types at once.
- **Related work to check later** (cited in its Section 2):
  - Meta-Harness, HarnessX, HarnessDev
  - SEAGym, Evo-Bench
  - SkillOpt, RRSI
  - Adaptive Auto-Harness, Continual Harness
  - "Simple Baselines", "Rethinking the Evaluation of Harness Evolution"
