# Xtron: a self-evolving harness

A lightweight, token-efficient coding harness that learns from its own failures: it adds tools, refines its prompt rules, and builds up repo-specific skills, keeping each change only if it passes a private evaluator.

**Status:** research and learning. Nothing is built yet.

## Direction (from the research)

- **Base:** a version-pinned extension on [Pi](https://github.com/earendil-works/pi), not a fork and not a from-scratch harness.
- **Learning:** tools, prompt rules and skills — text and code the harness loads. No model fine-tuning for now.
- **Gate:** every self-edit must pass a private eval suite before it's kept.
- **Metric:** tokens and seconds per solved task, at a pass rate that doesn't drop.
- **Timing:** changes land between sessions, as git branches you review.

## Folder map

| Path | What it is |
|---|---|
| `docs/00-learning-plan.md` | The order we study things in, with questions to answer at each step |
| `docs/01-how-pi-works.md` | Pi explained from its source: loop, prompt, sessions, compaction, extensions, skills, safety |
| `docs/02-design.md` | Design draft: repo attachment, what can change, learning cycle, evaluation, model independence, open questions |
| `research/feasibility-report.md` | Full research report: prior art, feasibility, build-vs-borrow, phased plan, risks |
| `research/notes/` | Sourced notes behind the report, one file per research track |

## Research notes

| File | Covers |
|---|---|
| `prior_art_self_evolving_agents.md` | DGM, SICA, Live-SWE-agent, ACE, GEPA, Hermes, DeepSeek Harness, shipped products |
| `open_source_harness_bases.md` | Pi, OpenCode, Codex CLI and others: licence, size, extension surface, token overhead |
| `token_efficiency_latency.md` | Where tokens go, prompt caching, tool surface, compaction, edit formats, latency |
| `self_improvement_loop_design.md` | Failure signals, change generation, verification, failure modes, guardrails |
| `repo_specific_adaptation.md` | Fine-tuning vs skills, rules and memory for per-repo learning |
| `paper_xu_2026_self_evolving_harness.md` | Xu 2026: one model rewrites its own harness from a 49-line seed; reaches production-harness level |
