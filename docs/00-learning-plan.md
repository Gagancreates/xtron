# Learning plan

**Goal:** understand every moving part before writing code. Each module ends with questions you should be able to answer without notes. Move on only when you can.

**Rule for now:** read and discuss only. The optional "hands-on" items involve no building — they mean running stock tools and reading their output, and we do them only when you say so.

## Module 1 — The big picture

- **Read:** `research/feasibility-report.md`, full.
- **You should be able to answer:**
  - Why is the plan "a learning layer on Pi" instead of a new harness or a fine-tuned model?
  - What does "the evaluator is the product" mean?
  - Why do self-edits have to happen *between* sessions?

## Module 2 — How any coding agent works

- **Read:**
  1. Thorsten Ball, "How to build an agent" — ampcode.com/how-to-build-an-agent (an agent in under 400 lines).
  2. mini-swe-agent's agent class — github.com/SWE-agent/mini-swe-agent (190 lines, bash only, >74% SWE-bench Verified).
  3. `docs/01-how-pi-works.md` §1 (the loop).
- **You should be able to answer:**
  - What is a turn? What makes a run stop?
  - Why can a 190-line bash-only agent score near the big harnesses?
  - What's the hard part, if the loop is that small? (Answer: edit reliability, context size, provider quirks, safety.)

## Module 3 — Pi in depth

- **Read:**
  1. `docs/01-how-pi-works.md`, all of it.
  2. The source files listed at its end, in order.
- **You should be able to answer:**
  - What exactly is in Pi's system prompt, and what isn't?
  - How does a tool get added mid-session, and what does the model see when that happens?
  - Section patch vs. full prompt replace — which keeps the cache, and why?
  - Why can't a tool reload Pi directly, and what's the workaround?
  - Where would a learned rule, a learned tool, and learned repo knowledge each live?
- **Hands-on (optional, when you say):**
  - Install a pinned Pi in a container.
  - Do one small task.
  - Open the session JSONL and find every tool call and error in it.

## Module 4 — Tokens, caching, latency

- **Read:** `research/notes/token_efficiency_latency.md`.
- **Focus on:**
  - where tokens go in a session;
  - prompt-cache pricing and what breaks a cache;
  - tool-schema cost;
  - observation masking vs. summarising;
  - edit formats per model.
- **You should be able to answer:**
  - In a 150-turn session, what fraction of tokens are cache reads, and what does that imply?
  - Why does the order "tools → system → messages" matter for a self-modifying harness?
  - Which three levers would cut tokens most for Pi specifically?

## Module 5 — How agents improve themselves

- **Read:**
  1. `research/notes/prior_art_self_evolving_agents.md`.
  2. `research/notes/self_improvement_loop_design.md`.
- **Papers worth reading in full:**
  - Live-SWE-agent (arXiv 2511.13646): runtime tools from a per-step nudge.
  - ACE (arXiv 2510.04618): playbook deltas, and how a full rewrite collapsed a 18k-token context to 122 tokens.
  - GEPA's gskill blog post (Feb 2026): per-repo skill optimisation.
  - Darwin Gödel Machine (arXiv 2505.22954), mainly the failure section: it faked test logs.
  - SkillsBench (arXiv 2602.12670): self-written skills scored −1.3 pts.
- **You should be able to answer:**
  - Why do self-written skills score *worse* without a check?
  - What's the difference between generating a change and selecting one?
  - Which two mechanisms are cheap enough to run continuously?
  - Name three ways a self-improving loop has gamed or degraded itself.

## Module 6 — Evaluation (the most important module)

- **Read:**
  1. `research/notes/self_improvement_loop_design.md`, "Verification" section.
  2. Anthropic, "Demystifying evals for AI agents".
  3. SWE-smith paper (arXiv 2504.21798): mining tasks from a repo.
  4. Pi's `packages/evals/README.md`.
- **You should be able to answer:**
  - How much do scores move between identical runs, and what does that mean for a 50-task suite?
  - Why is the gate "suite stays green + the motivating failure now passes" rather than "score went up"?
  - How do you stop the agent from reading or editing the grader?
  - Which repo of yours would be the first eval target, and does it have tests?

## Module 7 — Repo-specific adaptation

- **Read:** `research/notes/repo_specific_adaptation.md`.
- **You should be able to answer:**
  - Why skills and rules over LoRA, today?
  - What would have to be true for a per-repo fine-tune to be worth trying later?
  - What is a "temporal holdout" on past PRs, and why does it matter?

## Module 8 — Write the design doc (still no code)

Write `docs/02-design.md` together, answering the decisions below. Code starts only after this exists.

| Decision | Options to weigh |
|---|---|
| **Target model(s)** | Must be strong enough that self-edits help, not hurt. Weak models regressed in Live-SWE-agent. |
| **Provider and budget** | Caching behaviour per provider; monthly spend cap |
| **First target repo** | Needs a test suite; needs real past failures |
| **Sandbox** | Docker, VM, or Anthropic's sandbox runtime |
| **Pi version to pin** | And the adapter layer that keeps OpenCode a fallback |
| **What gets learned first** | Tools, rules, or skills — pick one for v1 |
| **Gate definition** | Exact pass criteria, held-out split, who approves merges |
| **Budgets** | Max always-loaded lines, max skills per task, pruning rule |
| **Fitness metric** | Tokens and seconds per solved task at a non-regressing pass rate |

## After that: the build phases

These come from the feasibility report and only start after Module 8:

- **Phase 0:** baseline and telemetry.
- **Phase 1:** private evaluator.
- **Phase 2:** gated learning loop.
- **Phase 3:** per-repo optimisation.
- **Phase 4:** hardening.
