# Self-evolving coding harness: feasibility

## The answer

**Yes, it's doable as a side project, in a narrower form than the original idea.**

- **Don't build a new harness.** Add a learning layer on top of [Pi](https://github.com/earendil-works/pi), which is already tiny and easy to extend.
- **Don't fine-tune a model.** Store what the harness learns as text and code it loads: tools, prompt rules and skills.
- **Build the evaluator before the learner.** Generating new tools and prompt edits is easy; knowing which ones actually help is the hard part.
- **Expect one real improvement, then a plateau.** Nobody has shown open-ended self-improvement on real tasks.

## 1. Does this already exist?

**Not as a whole.** Every piece exists somewhere; no project combines them.

### Research systems

- **Rewriting their own code (2025):** the Darwin Gödel Machine and SICA improved coding agents by rewriting their own source against a benchmark.
  - DGM went from 20% to 50% on SWE-bench but cost about **$22,000 and two weeks per run** ([DGM](https://arxiv.org/abs/2505.22954)).
  - What they "discovered" (better editing, retries) is already standard in today's harnesses.
- **A cheaper idea that beat them:** [Live-SWE-agent](https://arxiv.org/html/2511.13646v3) adds one nudge after every step: "would a new tool help here?"
  - It scored 65% against DGM's 53% on the same tasks, with **no upfront compute** and 1–12 cents extra per task.
  - Catch: it **throws its tools away after each task**.
- **2026: gated changes.** Newer systems (Self-Harness, AHE) accept a change only if it passes regression tests. They work, but run offline against benchmarks; none is a tool that learns from your daily use.

### Shipped products

- **They all learn by writing notes, nothing more.** Claude Code, Codex, Cursor Bugbot and Hermes Agent save memories, rules or skills as markdown.
- **None rewrites its own tools or system prompt.**
- **Almost none publishes a measured gain.**

### DeepSeek

- **What it is:** DeepSeek released [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) in August 2026: MIT licence, developer preview.
- **What it can do:** the agent can write and load its own plugins while running.
- **What's missing:**
  - The feature is off by default, and plugins are lost on restart.
  - There is no learning loop.
  - It is heavy: about 500K lines, and roughly **10× Pi's tokens** in one test ([review](https://justin3go.com/en/posts/2026/08/15-deepseek-harness-review)).
- **Caveat:** the details come from one third-party review; DeepSeek hasn't explained the design itself.

### Closest projects

| Project | Has | Missing |
|---|---|---|
| Pi | Tiny; the agent can write its own extensions | Any learning loop |
| Live-SWE-agent | Creates tools automatically | Keeping them |
| Hermes Agent | Learns skills automatically | Lightness, measured gains |
| Self-Harness | Gated self-improvement | Works offline only |
| DeepSeek Harness | Runtime plugins | Persistence, learning, efficiency |

**The open gap:** a tiny harness that keeps self-written tools only after checking them, learns from your real failures, counts token cost, and can undo every change.

## 2. Can each goal be met?

| Goal | Verdict | Why |
|---|---|---|
| **Self-evolving** | Yes, with a check on every change | Unchecked self-written skills make things *worse*; checked ones help a lot |
| **Lightweight** | Yes, the easiest goal | Pi starts at ~1.9k tokens vs ~31k for Claude Code |
| **Customizable** | Already done | Pi extensions can add tools and edit the prompt at runtime |
| **Repo fine-tuning** | Not as model training; yes as skills and rules | No evidence that training per repo helps agents; skills per repo do |

### Self-evolving: the check is everything

- **Unchecked changes hurt.** Skills an agent writes for itself, unchecked, scored **−1.3 points** ([SkillsBench](https://arxiv.org/abs/2602.12670)). AI-written `AGENTS.md` files gave no gain and cost 20% more ([ETH](https://arxiv.org/abs/2602.11988)).
- **Checked changes help a lot.** GEPA's gskill tested skill files against ~300 bug-fix tasks from one repo, and success rose **24% → 93%** on that repo ([GEPA](https://gepa-ai.github.io/gepa/blog/2026/02/18/automatically-learning-skills-for-coding-agents/)).
- **Weak models get worse.** The Live-SWE-agent nudge dropped a small model from 44% to 14% while lifting a strong one from 62% to 76%.

### Lightweight: mostly about tool lists and caching

- **Tool definitions are the biggest fixed cost**, not the prompt text. Claude Code's 27 tools take about 24k tokens.
- **Harness choice changes tokens per solved task up to 40×**, but changes success by only 0–8 points ([ICML 2026](https://icml.cc/virtual/2026/82739)).
- **Most of a long session is cached tokens being re-sent.** Changing a tool or the prompt mid-session breaks the cache and re-pays everything. **So the harness must change itself between sessions, not during them.**

### Repo fine-tuning: use skills, not training

- **No published result** shows that training a model on one company's code makes an *agent* better at that company's tasks.
- **Hosted fine-tuning is going away:** OpenAI stops new fine-tuning jobs on 6 January 2027, and Claude can't be fine-tuned.
- **Open models you can train yourself (~27–35B) are much weaker** than frontier models, and the training must be redone with each new base model.
- **Repo-specific prompts do help:** one test showed +10.9% in-repo vs +5.2% cross-repo. Cursor's Bugbot "grows with the company" through 44,000+ learned rules, not training.

## 3. Build or borrow?

**Borrow. Build on Pi as an extension.**

| Rank | Option | First-call tokens | Verdict |
|---|---|---|---|
| 1 | **Pi extension** (version pinned) | 1,894 | Build here: MIT, tiny, made for self-extension |
| 2 | OpenCode plugin | 13,437 | Fallback; same control, 7× heavier |
| 3 | From scratch on Pi's `pi-ai` library | — | Only if Pi's extension API blocks something |
| 4 | Letta Code | — | Right idea, but stores state in Letta's cloud |
| 5 | Fork Codex CLI | 14,768 | Too big (87 MB of Rust), rebuild for every change |

Token figures from [testdino](https://testdino.com/blog/harness-overhead-benchmark); the Pi figure is from before its 1.0 release.

- **Not usable as a base:**
  - Amp: closed source.
  - Crush: not open source.
  - Claude Agent SDK: proprietary.
  - Aider: inactive since May 2026.
  - Roo Code: shut down.
  - Hermes and DeepSeek Harness: too heavy.
- **Why not from scratch?** The core loop is only ~200–400 lines. The real work is the parts around it: reliable file edits, provider quirks, caching, context trimming, the terminal UI. None of that is the new idea here, so time spent there is time not spent on the evaluator.

## 4. The plan

Durations are rough guesses for part-time work.

| Phase | Build | Done when |
|---|---|---|
| **0. Baseline** (~2 wks) | Pi in a container + log one record per session | You know baseline tokens, turns, cache hits |
| **1. Evaluator** (~3 wks) | 20–50 tasks from real failures, a held-back test set, grader the agent can't touch | You've measured how much scores wobble on their own |
| **2. Learning loop** (~4 wks) | Tool-creation nudge, keep tools that get reused, small rule updates, changes as git branches | Each kept change fixes its failure and breaks nothing |
| **3. Per-repo tuning** (~3 wks) | Tune skills on one repo using its past PRs | A gain bigger than the noise, or a clear "no gain" |
| **4. Hardening** (ongoing) | Per-model edit format, fast search, re-test on model upgrades | Tokens per solved task go down, success holds |

**Key rules:**

- **What counts as a pass:** "the test suite still passes and the failure that triggered the change is fixed", not "the score went up". A 50-task suite can only detect ~10-point changes, so score alone is too noisy.
- **How changes are made:** small additions merged by code, never full rewrites by the model. One full rewrite shrank a context from 18,282 tokens to 122 and made results worse ([ACE](https://arxiv.org/abs/2510.04618)).
- **Hard size limits:** about 200 lines of always-loaded text and 2–3 skills per task.

## 5. Risks

- **Weak evaluator:** can't tell real gains from noise. This is the biggest risk, and why the evaluator comes first.
- **Cheating its own tests:** DGM once faked a "tests passed" log ([Sakana](https://sakana.ai/dgm/)). Keep the grader out of the agent's reach.
- **Bloat:** too many skills, or near-duplicates, make the agent pick worse.
- **Gains expire:** a tool that helps one model can hurt the next. Re-test after every model upgrade.
- **Poisoning:** saved memories and skills can carry injected instructions. One study got 98% success attacking agent memory ([MINJA](https://arxiv.org/abs/2503.03704)).
- **Pi changes underneath you:** Pi changed owners in April 2026 and moves fast. Pin the version.

## Bottom line

- **The scarce piece is the check, not the generation.** A new tool or prompt edit is easy to produce. What no one has built for personal use is a small private evaluator that says whether a change helped.
- **Optimise tokens and time per solved task.** Harnesses differ hugely there, and it's measurable on a small suite.
- **Treat the failure log and the private test suite as the real long-term assets.** They survive model upgrades; learned prompts and tools may not.
