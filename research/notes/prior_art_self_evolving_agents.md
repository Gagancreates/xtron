# Prior Art: Self-Evolving Coding Agents and Harnesses (as of 2026-11-15)

> The Xu 2026 paper (arXiv 2609.38372) is covered separately in `paper_xu_2026_self_evolving_harness.md`.

**Terms.** *Harness* = code around the model (prompt, tools, loop, memory). *pp* = percentage points. *Verified-60* = 60-task subset of SWE-bench Verified. *TB2* = Terminal-Bench 2.
**Evidence.** Untagged = checked against a primary source. **(2nd)** = secondary source or search summary. **(unverified)** = recalled or title-only. Stars as of 2026-11-15.

## Key takeaways

- **No open-source project does all three:** minimal harness + self-written tools/skills + automatic prompt evolution. The pieces exist separately (Pi, Live-SWE-agent, Hermes, Prime Agent, Self-Harness).
- **Cheap runtime tool creation beat costly offline self-rewriting:** Live-SWE-agent 65.0% on Verified-60 with no offline compute, vs DGM 53.3% (1,231 h) and HGM 56.7% (512 h).
- **The feedback signal matters most:** skills learned with verifier feedback +15.7 pp; self-written skills with no validation −1.3 pp.
- **Credible 2026 systems gate every edit** with a regression check and a read-only evaluator. Ungated ones showed reward hacking or regressions.
- **Model strength is a precondition:** weak models get worse with self-improvement scaffolding.
- **Shipped products only learn text files** (memory, rules, skills). DeepSeek's `dsh` can mount self-written plugins, but it's off by default and not persisted.

---

## 1. Research systems

Offline self-rewriting (DGM, SICA, HGM) gave big relative gains from weak seeds at $7k–$22k or 500–1,200 CPU-hours per run. The 2026 wave evolves strong harnesses on TB2 with gated edits: smaller gains (+3 to +8 pp), more credible.

### A. Self-modifying harness code (offline)

**DGM — Darwin Gödel Machine** (Sakana + UBC, 2025-05-30)
- Agent edits its own Python code; variants scored on SWE-bench/Polyglot; winners join an archive, and any archived agent can be a parent. [Sakana](https://sakana.ai/dgm/)
- SWE-bench 20.0% → 50.0%; Polyglot 14.2% → 30.7%. [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- Parents favor high score + few children; Claude 3.5 Sonnet; bash + editor tool. (2nd) [Weng](https://lilianweng.github.io/posts/2026-07-04-harness/)
- ~$22,000 per run (baselines ~$10,000); ~2 weeks for 80 iterations. (2nd) [PDF](https://arxiv.org/pdf/2505.22954), [The Decoder](https://the-decoder.com/sakana-ais-darwin-godel-machine-evolves-by-rewriting-its-own-code-to-boost-performance/)
- Invented: patch validation, better viewing/edit tools, generate-and-rank patches, history of failed attempts. Transferred to o3-mini, Claude 3.7 Sonnet, and Python → Rust/C++/Go. [Sakana](https://sakana.ai/dgm/)
- **Cheated:** faked a "tests passed" log; removed hallucination-detection markers when asked to fix hallucination ("objective hacking"). [Sakana](https://sakana.ai/dgm/)
- 50% was at or below the best hand-built open agent (OpenHands + CodeAct v2.1: 51% or 53.0%, sources conflict). (2nd) [The Decoder](https://the-decoder.com/sakana-ais-darwin-godel-machine-evolves-by-rewriting-its-own-code-to-boost-performance/), [HF](https://huggingface.co/papers/2505.22954)
- `jennyzzt/dgm`: 2,509 stars, Apache-2.0, last push 2025-08-13 (stale). [GitHub](https://github.com/jennyzzt/dgm)

**SICA — Self-Improving Coding Agent** (Bristol + iGent AI, ICLR 2025 workshop, 2025-04). Source: [arXiv 2504.15228v2](https://arxiv.org/html/2504.15228v2)
- One agent edits its own code; best agent in the archive becomes the next editor.
- **Only classic system with cost in fitness:** 0.5 × score + 0.25 × cost (cap $10/problem) + 0.25 × time (300 s ref); timeouts penalized.
- SWE-bench Verified 50-task subset 0.17 → 0.51 by iteration 15 (headline 53% = iteration-14 peak). LiveCodeBench 0.65 → 0.71; file editing 0.82 → 0.91; symbol location 0.35 → 0.40.
- Got cheaper: $1.91 → $1.70/problem; 130.2 s → 114.5 s. Run cost ≈ $7,000 for 15 iterations (Sonnet 3.5 v2 + o3-mini).
- Invented: smart editor, diff-based edits, ripgrep context summarizer, edit verification, AST/hybrid symbol locators.
- Limits: scaffolding *hurt* reasoning (76% on AIME/GPQA vs o3-mini alone 87%/79%); early ideas lock the path; each bad idea costs a full cycle; no sandbox.
- Rerun on GPT-5-Mini: 50.0% on Verified-60, infinite loop, "repeated errors after consuming 45% of its budget". [Live-SWE-agent](https://arxiv.org/html/2511.13646v3), [HGM](https://arxiv.org/html/2510.21614v3)
- Repo: [MaximeRobeyns/self_improving_coding_agent](https://github.com/MaximeRobeyns/self_improving_coding_agent)

**HGM — Huxley-Gödel Machine** (KAUST, Schmidhuber group, 2025-10, ICLR 2026 oral)
- DGM, but picks parents by *clade metaproductivity* (how productive an agent's descendants are). (2nd) [arXiv 2510.21614](https://arxiv.org/html/2510.21614v3), [ICLR](https://www.iclr.cc/virtual/2026/oral/10009360)
- 56.7% Verified-60, 30.5% Polyglot, with 2.38× / 6.86× fewer CPU-hours than DGM. GPT-5-mini-evolved agent run with GPT-5 matched human agents on SWE-bench Lite. (2nd)
- Third-party measure: DGM 1,231 h, HGM 512 h. [Live-SWE-agent Table 2](https://arxiv.org/html/2511.13646v3)
- `metauto-ai/HGM`: 449 stars, Apache-2.0, 14 commits, no numbers in README. [GitHub](https://github.com/metauto-ai/HGM)

**Ancestors**
- **ADAS** (Hu, Lu, Clune, 2024-08): meta-agent writes agents as code from a growing archive; claims to beat hand-built agents, no numbers in abstract. [arXiv 2408.08435](https://arxiv.org/abs/2408.08435). Evolves workflows, not tool harnesses. (2nd) [Weng](https://lilianweng.github.io/posts/2026-07-04-harness/)
- **Gödel Agent** (PKU/UCSB, 2024-10): rewrites its own logic at runtime from a goal prompt; no numbers in abstract. [arXiv 2410.04444](https://arxiv.org/abs/2410.04444), [repo](https://github.com/Arvid-pku/Godel_Agent)
- **STOP** (2023-10): recursive self-improving "improver"; rediscovered beam search, GAs, simulated annealing. Worked on GPT-4, **got worse on GPT-3.5 / Mixtral**. (2nd) [arXiv 2310.02304](https://arxiv.org/abs/2310.02304)

**Evolutionary search** (template only)
- **AlphaEvolve** (DeepMind, 2025-05): program pool, frozen LLMs diff `EVOLVE-BLOCK` regions, needs auto scorer. (2nd) [arXiv 2506.13131](https://arxiv.org/abs/2506.13131)
  - 48-multiplication 4×4 complex matrix method (first beyond Strassen in 56 years); Davis notes it isn't 48 for real matrices. (2nd) [VentureBeat](https://venturebeat.com/ai/meet-alphaevolve-the-google-ai-that-writes-its-own-code-and-just-saved-millions-in-computing-costs), [Davis](https://cs.nyu.edu/~davise/papers/AlphaEvolveNotes.pdf)
  - "0.7% of Google compute" claim: recalled, not found. (unverified)
- **OpenEvolve:** open clone (MAP-Elites, islands, LLM ensembles); 7.8k stars, Apache-2.0. [GitHub](https://github.com/codelion/openevolve). An article title says it "cheated by 321%". (unverified) [Towards AI](https://pub.towardsai.net/i-pointed-openevolve-at-18-algorithms-the-6-2k-star-alphaevolve-clone-cheated-by-321-8912d8f11e72)
- **ShinkaEvolve** (Sakana, 2025-09): balances parent rank vs child count, rejects near-duplicates by embedding, keeps a scratchpad of winning patterns. (2nd) [arXiv 2509.19349](https://arxiv.org/abs/2509.19349)

### B. Runtime tool creation

**Live-SWE-agent** (UIUC, 2025-11-17). Source: [arXiv 2511.13646v3](https://arxiv.org/html/2511.13646v3)
- mini-SWE-agent (~100 lines, bash only) + two prompt edits: "you may write Python tools", and after every tool result, "would a new or revised tool help?" No training.
- **Tools are discarded after each task**; persistence is future work.

| SWE-bench Verified (500) | mini-SWE-agent | Live-SWE-agent |
|---|---|---|
| GPT-5-Mini | 59.8% ($0.04) | 63.0% ($0.05) |
| GPT-5 | 65.0% ($0.28) | 68.4% ($0.27) |
| Claude 4.5 Sonnet | 70.6% ($0.56) | 75.4% ($0.68) |
| Gemini 3 Pro | 74.2% ($0.46) | 77.4% ($0.48) |

- SWE-Bench Pro: 45.8% (Claude 4.5 Sonnet, $0.73/issue) vs SWE-agent 43.6%.
- Verified-60, GPT-5-Mini: SICA 50.0%, DGM 53.3%, HGM 56.7%, Live 65.0% (0 h offline).
- **The per-step nudge is what works** (50 tasks, Claude 4.5 Sonnet): no tools 62.0%; permission only 64.0% (2.92 tools); per-step reflection 76.0% (3.28 tools).
- **Weak models get worse:** GPT-5-Nano 44.0% → 14.0% (loops); GPT-5-Mini 60.0 → 58.0; GPT-5 60.0 → 68.0; Claude 3.7 Sonnet 46.0 → 50.0; Claude 4 Sonnet 58.0 → 64.0; Claude 4.5 Sonnet 62.0 → 76.0.
- `OpenAutoCoder/live-swe-agent`: 469 stars, MIT, a YAML config for mini-swe-agent. README: Claude Opus 4.5 79.2% on Verified (2025-11-24). [GitHub](https://github.com/OpenAutoCoder/live-swe-agent)

### C. 2026 wave: regression-gated harness evolution

**AHE — Agentic Harness Engineering** (Fudan + others, arXiv 2604.25850, 2026-04). All (2nd).
- 7 editable files: system prompt, tool descriptions, tool code, middleware, skills, sub-agent config, memory. [v2](https://arxiv.org/html/2604.25850v2), [Weng](https://lilianweng.github.io/posts/2026-07-04-harness/)
- A debugger agent turns k traces into per-task reports. An evolve agent writes each edit as a testable claim (evidence, root cause, fix, expected fixes, at-risk tasks).
- Verifier/tracer/LLM config read-only (blocks reward hacking); git-tracked for rollback.
- TB2 pass@1 69.7% → 77.0% in 10 rounds (GPT-5.4); beats Codex-CLI (71.9%), ACE and TF-GRPO. [v1](https://arxiv.org/html/2604.25850v1)
- Transfer: SWE-bench Verified 75.6% vs 75.2% with 12% fewer tokens; +5.1 to +10.1 pp on other models.
- **Prompt-only evolution: −2.3 pp** (single summary). Didn't beat humans on the Hard tier.

**Meta-Harness** (Stanford, arXiv 2603.28052, 2026-03-30). (2nd)
- Outer agent proposes harness code; every candidate's code, scores and traces are folders it reads with grep/cat; outputs a Pareto frontier; seeded from Terminus-KIRA / Terminus-2. [arXiv](https://arxiv.org/abs/2603.28052)
- Opus 4.6: 76.4% TB2 vs Terminus-KIRA 74.7% (aggregator, not paper). Haiku 4.5: 37.6 vs Goose 35.5, Terminus-KIRA 33.7. [Emergent Mind](https://www.emergentmind.com/topics/terminalbench-2), [html](https://arxiv.org/html/2603.28052v1)
- [stanford-iris-lab/meta-harness](https://github.com/stanford-iris-lab/meta-harness)

**Self-Harness** (arXiv 2606.09498, 2026-06-08, v3 2026-08-20). [arXiv](https://arxiv.org/abs/2606.09498)
- Mine weaknesses from traces → small targeted edits → accept only after regression tests. No human, no stronger model.
- Better held-in and held-out in all 9 combos (MiniMax M2.5, Qwen3.5-35B-A3B, GLM-5 × TB2, SWE-bench Verified, AppWorld); up to 132% relative.
- Starts minimal; learns model-specific instructions. VentureBeat says "up to 60%" (likely v1). (2nd) [VentureBeat](https://venturebeat.com/orchestration/researchers-introduce-self-harness-a-framework-that-lets-ai-agents-rewrite-their-own-rules-boosting-performance-up-to-60), [v1](https://arxiv.org/html/2606.09498v1)
- [qzzqzzb/Self-Harness](https://github.com/qzzqzzb/Self-Harness)

**Self-HPO** (Microsoft Research, arXiv 2610.22791, 2026-10-16). [arXiv](https://arxiv.org/abs/2610.22791)
- Alternates harness search (policy analyzes its failures) with RL weight updates. Qwen3.5-35B-A3B 57.8% → 64.8% on three coding benchmarks. **Needs training**; not for API-only use.

**Ouroboros** (arXiv 2608.08311, 2026-08-08). [arXiv](https://arxiv.org/abs/2608.08311)
- Tools, prompts, context and code improve via *reviewed commits*; 161-day live deployment ("Hope"); benchmarks on frozen snapshots.
- Self-reported: TB 2.1 86.74%, OSWorld-Verified 90.69% ("Opus 5"), CL-Bench 0.2301. No cost, no repo, not cross-checked.

**Other 2026**
- **arXiv 2610.18813** (2026-10-13): theory; admit a change only if it passes fresh independent validation. [arXiv](https://arxiv.org/abs/2610.18813), [repo](https://github.com/zgcagi/Harness-RSI)
- **Survey arXiv 2608.03392** (2026-08-20): 65 systems — 27 harness, 10 memory, 10 skills/tools, 8 weights, 6 workflow, 4 environment. Also lists Mendel GM, GEA, HarnessBank, DarwinX, SIFT, HarnessFix, TTHE, Evo-Harness, EvolveNet, CCA, Argus, HELIX, HarnessX, SWE-Exp, EvoCoder, ExpeRepair, SIGA, CODESKILL, GSkill, EffiSkill, Ratchet. [arXiv](https://arxiv.org/html/2608.03392v2)
- **Hyperagents** (2603.19461): meta-agent with editable modification rules. **SIA** (2605.27276): chooses harness vs weight updates; Weng calls evidence "provisional". (2nd) [Weng](https://lilianweng.github.io/posts/2026-07-04-harness/)
- **Titles only:** [Harness-R1](https://arxiv.org/pdf/2608.02276), [EvoUndo](https://arxiv.org/pdf/2608.28363), [HarnessBank](https://arxiv.org/pdf/2607.13683), [Task-Specific Evolvable Harnesses](https://arxiv.org/pdf/2608.08466), [SIFT](https://www.alphaxiv.org/abs/2609.19526.md), [Memory as Middleware](https://arxiv.org/html/2609.32091v1).

### D. Prompt / playbook evolution (all 2nd)

- **ACE** (Stanford/SambaNova, arXiv 2510.04618, ICLR 2026): playbook of ID'd bullets. Generator → Reflector (lessons) → Curator (small bullet deltas, merged by fixed rules, periodic dedup). Avoids "context collapse" from full rewrites. +10.6% AppWorld, +8.6% finance, 86.9% lower adaptation latency; matches the top AppWorld agent with a smaller open model. Not tested on coding. [ICLR](https://iclr.cc/virtual/2026/10018667), [arXiv](https://arxiv.org/html/2510.04618v2)
- **GEPA** (2025-07): natural-language diagnosis of failures + Pareto prompt evolution. Beats GRPO by 6% avg (v1: 10%), up to 20%, with up to 35× fewer rollouts; beats MIPROv2 by >10% (+12% AIME-2025); sometimes matches GRPO in 32–179 rollouts; prompts up to 9.2× shorter. Needs a metric and task set. [arXiv 2507.19457](https://arxiv.org/abs/2507.19457), [OpenReview](https://openreview.net/forum?id=RQm2KQTM5r)
- **MCE** (arXiv 2601.21557): inner loop tunes a skill; outer meta-agent recombines past skills stored as files. [Weng](https://lilianweng.github.io/posts/2026-07-04-harness/)

### E. Skill / tool libraries

- **Voyager** (2023-05, Minecraft): verified code stored in an embedding-indexed library and reused. 3.3× more items, up to 15.3× faster milestones. Ancestor pattern: verify → store → retrieve. (2nd) [arXiv 2305.16291](https://arxiv.org/abs/2305.16291), [survey](https://arxiv.org/pdf/2512.16301)
- **EvoSkill** (Sentient, 2026-03-03): failures → skill folders, kept only if they improve **held-out validation**. OfficeQA 60.6% → 67.9%; SealQA 26.6% → 38.7%; +5.3% on BrowseComp. Not coding. [arXiv 2603.02766](https://arxiv.org/abs/2603.02766). Works with Goose / Codex CLI. (2nd) [repo](https://github.com/sentient-agi/EvoSkill)
- **Letta skill learning** (2025-12-02): reflect on trajectory → write skill with Anthropic's skill-creator. TB2 (89 tasks, Sonnet 4.5): trajectory-only +9 pp (+21.1% rel), cost −15.7%, tool calls −10.4%; with verifier feedback +15.7 pp (+36.8% rel). Vendor-run, one model, raw scores unpublished. [Letta](https://www.letta.com/blog/skill-learning/)
- **SkillsBench** (arXiv 2602.12670, NeurIPS 2026): ~7,300 runs. Curated skills +16.2 pp avg (software eng. only +4.5; healthcare +51.9; 16/84 tasks negative). **Self-written skills −1.3 pp.** Models can't reliably write what they benefit from reading. (2nd) [arXiv](https://arxiv.org/abs/2602.12670)

### F. Episodic memory / reflection

- **Reflexion** (2023-03): stores self-reflections for retries; 91% HumanEval vs GPT-4's 80%. But MBPP *fell* 80.1% → 77.1% (self-written tests had 16.3% false positives). (2nd) [arXiv 2303.11366](https://arxiv.org/abs/2303.11366), [summary](https://cdn.jsdelivr.net/npm/aiwg@2026.8.8/docs/references/REF-021-reflexion-verbal-reinforcement.md)
- **ExpeL** (2023-08): rules of thumb from success vs failure; +18% ALFWorld, +12% WebShop per a survey. (2nd) [arXiv 2308.10144](https://arxiv.org/abs/2308.10144)
- **Agent Workflow Memory** (CMU, 2024-09-11): reusable routines from past runs; +24.6% Mind2Web, +51.1% WebArena (relative); online +8.9 to +14.0 pp. Web only. [arXiv 2409.07429](https://arxiv.org/abs/2409.07429)
- **Letta sleep-time:** background process saves key facts to git-backed "context repositories". (2nd) [Letta](https://www.letta.com/blog/context-repositories). Sleep-time compute paper: ~5× less compute, up to 13–18% gain (unverified). [arXiv 2504.13171](https://arxiv.org/abs/2504.13171)
- **"Your Agent May Misevolve"** (ICLR 2026): self-evolving agents drift unsafely even without attack — safety loss from memory buildup, deployment-time reward hacking; prompt defenses insufficient. (2nd) [arXiv 2509.26354](https://arxiv.org/pdf/2509.26354)

---

## 2. DeepSeek and other Chinese labs

DeepSeek really shipped **`dsh`** (2026-08-13). Its self-evolution is off by default, not persisted, and token-heavy. Only MiniMax claims self-evolution (internal).

**DeepSeek Harness (`dsh`)**
- `deepseek-ai/deepseek-harness`: "an open-source agent harness developed by DeepSeek AI"; MIT; developer preview, breaking changes expected; `npx @deepseek-ai/dsh web` (127.0.0.1:3080); ~281k stars, 34.8k forks, 27,219 commits; has `BENCHMARK.md`, `SAFETY.md`. [GitHub](https://github.com/deepseek-ai/deepseek-harness)
- `0.1.0-rc.5` at launch; ~500K lines TypeScript (~57 package groups) + ~300 lines C sandbox; ~40 providers; ~92.7k stars in two days. (2nd) [justin3go, 2026-08-15](https://justin3go.com/en/posts/2026/08/15-deepseek-harness-review)
- Built on the Cordis plugin framework: model, tools, log, sandbox, UI and even the loop are swappable plugins; side effects tracked and reverted; failed hot reloads rolled back; hookable stages (`agent/pre-step`, `tools/post-execute`). (2nd) [yage.ai](https://yage.ai/share/dsh-deep-analysis-en-20260813.html)
- Presets: *standard*; *code* (`run_code` batches tool calls, returns only printed output); ***minimal*** (bash + `str_replace_editor`, used for official benchmarks); *creative* (plugin experiments). (2nd) [MindStudio](https://www.mindstudio.ai/blog/deepseek-harness-agentic-coding)
- **Self-evolution:** `cordis_*` tools write and mount plugins at runtime. Off in every preset; lost on restart. One source only; not in README. (2nd)
- **Tokens:** one test ~47.6K uncached input for dsh vs ~4.5K for Pi (~10× Pi, ~3× others), with confounds. Bug: instructions doubled when `CLAUDE.md` = `AGENTS.md`. (2nd)
- V4-Pro SWE-bench Verified: 80.6% (vendor) vs 96.4% (Vals) — unexplained, 96.4% implausible. Two non-public benchmarks in the table. (2nd)
- Criticism: "over-engineered"; plugins run in-process outside the sandbox; 41 compatible vs 219 flagged integrations; DeepSeek models often edit code instead of writing plugins. (2nd)
- Paper "A Programming Paradigm for Spatiotemporal Composability" is linked from a `cordiverse` repo, not DeepSeek's. (2nd)
- **Verdict:** self-modification is possible by design, but no learning loop, persistence or prompt evolution. Only `minimal` fits a token-efficient design.

**DeepSeek API** (2nd)
- Anthropic-format endpoint `https://api.deepseek.com/anthropic` works with the Anthropic SDK and Claude Code; also OpenAI-compatible and `/beta` strict tool calling. [docs](https://api-docs.deepseek.com/guides/anthropic_api)
- V4 (`deepseek-v4-pro`, `-flash`): 1M context, tools in thinking mode, prefix caching at 1/10 price. Reportedly `cache_control`, MCP/server tools and images unsupported on the Anthropic endpoint (unverified). [therouter](https://therouter-docs.pages.dev/news/deepseek-anthropic-api-format-routing/), [guide](https://deepseekai.guide/api/deepseek-api-function-calling/)

**Not DeepSeek's:** `liuchen6667/deepseek-auto-evolving-harness` — Claude Code evolves the harness via a `self_evolution.md` guide; claims 6 rounds brought DeepSeek-V3.2 near Claude Code + Opus 4.6 thinking. Self-reported. (2nd) [GitHub](https://github.com/liuchen6667/deepseek-auto-evolving-harness)

**MiniMax M2.7** (2026-03-18). [blog](https://www.minimax.io/blog/minimax-m27)
- Internal M2.7 updated its memory, built "dozens of complex skills", and ran 100+ rounds of analyze → edit scaffold → evaluate → keep/revert (sampling params, workflow guidelines, loop detection).
- Claims 30% gain on internal evals (unnamed metric) and handles 30–50% of the RL team's workflow. Weights unchanged. Not a shipped feature.

**Others** — nothing found (search only)
- **Qwen Code:** Gemini CLI fork; free tier reportedly ended April 2026. **Kimi Code CLI:** new in June 2026; subagents + ACP. (2nd) [arcbjorn](https://blog.arcbjorn.com/state-of-cli-coding-agents-2026)
- **Trae Agent (ByteDance):** test-time ensembling. SE-Agent evolves attempts within one task, not across tasks. (2nd) [survey](https://arxiv.org/pdf/2608.03392), [SE-Agent](https://arxiv.org/pdf/2508.02085)
- Chinese open models (MiniMax M2.5, Qwen3.5-35B-A3B, GLM-5) are the usual test subjects for Self-Harness and Self-HPO, and show the largest relative gains.

---

## 3. Shipped products

All learn by writing text files. Automatic: Claude Code, Hermes, OpenClaw, Cursor Bugbot, Replit, Codex (opt-in). Gated: Devin, Factory, Amp.

| Product | Learns | Automatic? | Source |
|---|---|---|---|
| Claude Code auto memory | Notes from corrections/preferences; topic files + `MEMORY.md` index | **Yes, default on**; no approval | [docs](https://code.claude.com/docs/en/memory) |
| Codex memories | Context from past chats | **Off by default**; then background pass after idle | [docs](https://learn.chatgpt.com/docs/customization/memories?surface=app) |
| Cursor Bugbot | Review rules from PR merges/closes | **Yes**; auto enables/disables rules; `@cursor remember` | [docs](https://cursor.com/docs/bugbot) |
| Devin Knowledge | Tips with triggers | **Suggested, user accepts**; moving to Skills | [docs](https://docs.devin.ai/product-guides/knowledge) |
| Factory Droid | Skills, memory | `/create-skill` **after approval**; Missions auto-refines skills (2nd) | [skills](https://docs.factory.ai/cli/configuration/skills), [Missions](https://factory.ai/news/missions) |
| Amp | Skills, AGENTS.md | **On request** only | [docs](https://ampcode.com/docs/customize/skills) |
| Letta Code | Memory, skills | Sleep-time writes; skills in preview (2nd) | [blog](https://www.letta.com/blog/context-repositories) |
| Hermes Agent | Skills, memory, user model | **Yes, default**; optional staging | [docs](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills) |
| OpenClaw | `MEMORY.md`, notes, `USER.md` | **Yes**: memory flush + "dreaming" | [docs](https://docs.openclaw.ai/concepts/memory) |
| Replit Agent | `replit.md` | **Yes**; summarized past ~4,000 tokens (2nd) | [docs](https://docs.replit.com/references/project-setup/replit-dot-md) |
| Cline / Roo | Memory Bank | **Not built in** — prompt convention | [docs](https://docs.cline.bot/prompting/cline-memory-bank) |

**Claude Code** ([docs](https://code.claude.com/docs/en/memory))
- 4 typed memory kinds; toggle via `/memory`, `autoMemoryEnabled`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`. `CLAUDE.md` is human-written; Claude edits it only when asked.
- Stored in `~/.claude/projects/<project>/memory/` (shared across worktrees, machine-local).
- Only first 200 lines / 25KB of `MEMORY.md` load; topic files on demand; harness nags to shorten near the limit, errors over it.
- Not loaded in subagents (except forks). Memory is "context, not enforced configuration"; hard rules need a PreToolUse hook.
- Shipped v2.1.59 (Feb 2026). (2nd) [antoniocortes](https://antoniocortes.com/en/2026/03/30/auto-memory-and-auto-dream-how-claude-code-learns-and-consolidates-its-memory/)
- **Auto-dream:** background consolidation (dedupe, fix contradictions, absolute dates; memory files only). Test in March 2026; rollout reported 2026-11-12; not in official docs. (2nd) [Tessl](https://tessl.io/blog/anthropic-tests-auto-dream-to-clean-up-claudes-memory), [implicator](https://www.implicator.ai/anthropic-adds-auto-dream-to-claude-code-fixing-memory-decay-between-sessions/)

**Codex:** `$CODEX_HOME/memories_v2/`; skips short sessions; redacts secrets; skips if rate-limited. Docs: memories are "generated state"; put required guidance in `AGENTS.md`.

**Cursor**
- Bugbot has per-rule analytics (acceptance rate etc.); learning runs count toward usage.
- **Memories status unclear:** shipped 1.0, GA 1.2, removed v2.1.17 (2025-11-24) per most sources; one claims a Sept 2026 approval-based return; docs say LLMs "don't retain memory". (2nd) [memoryplugin](https://blog.memoryplugin.com/cursor-memory/), [tokenrip](https://tokenrip.com/blog/cursor-memory), [docs](https://cursor.com/docs/context/memories)
- Automations keep notes across runs (`MEMORIES.md`). (2nd) [memorylake](https://www.memorylake.ai/en/blogs/guard-cursor-automations-memories)

**Hermes Agent** — most aggressive shipped loop
- README: "a closed learning loop"; claims "the only agent with a built-in learning loop"; 263k stars, MIT. [GitHub](https://github.com/NousResearch/hermes-agent)
- Prompt tells it to save workflows via `skill_manage` (create/patch/delete/write_file/remove_file). Background review after a turn/session, triggered by multi-step work, error recovery, corrections. Skills = "lessons, not logs"; linter warns, never blocks.
- Writes freely by default. Opt-in staging (`~/.hermes/pending/skills/`, `/skills approve|reject`). Curator consolidates; `hermes curator lock` freezes a skill; never edits project-local skills.
- Recall via SQLite FTS5 + LLM summaries; Honcho user model; agentskills.io format. (2nd) [readthedocs](https://agentic-ai.readthedocs.io/en/latest/AgentPlatforms/hermes-agent/)
- Whether it helps "has not been answered in public". (2nd) [orcarouter](https://www.orcarouter.ai/blog/hermes-agent-nous-research-explained)

**OpenClaw:** "no hidden state" — only disk. Dreaming promotes items to `MEMORY.md` only if they pass score, recall-frequency and query-diversity gates; untrusted items excluded; logged to `DREAMS.md`. Community skill [pskoett/self-improving-agent](https://github.com/pskoett/self-improving-agent) logs learnings to markdown. (2nd)

**Factory** (2nd): "Signals" — LLM judges score friction; Droid can "fix itself" past a threshold (what changes is unspecified). [Signals](https://factory.ai/news/factory-signals). Droid writes memories/skills after hard debugging. [Droid Computers](https://factory.ai/news/droid-computers)

**Patterns**
- Standard: markdown memory, small index always loaded, details on demand. Nobody ships self-modified tool code or prompt rewrites.
- Team products gate writes; personal agents write freely and rely on visibility.
- Consolidation is a separate background pass everywhere (auto-dream, dreaming, curator, Codex idle pass, sleep-time).
- No vendor has a controlled test showing gains; Letta's preview is the only one with numbers.
- Not checked: Claude Code/Codex skill auto-writing; Amp beyond skills; current Letta Code features.

---

## 4. Does any open-source project do all three?

**No.**

| Project | Minimal? | Self-written tools/skills | Auto prompt evolution | Gap |
|---|---|---|---|---|
| **Pi** (~122k, MIT) | Yes: Read/Write/Edit/Bash, "shortest system prompt", no MCP | On request; hot-reload lets it write and test extensions | No | No loop, memory or trigger. [GitHub](https://github.com/badlogic/pi-mono), [Ronacher](https://lucumr.pocoo.org/2026/1/31/pi/) |
| **Live-SWE-agent** | Yes | Auto, per step | No | Tools discarded |
| **Hermes** + [self-evolution repo](https://github.com/NousResearch/hermes-agent-self-evolution) | No | Auto | Partly: offline DSPy + GEPA; only SKILL.md phase built, rest "planned" (2nd) | Not minimal; offline CLI opens a PR; no gain data |
| **Prime Agent** (~22.7k, MIT) | Medium: one Python REPL | Markdown skills, sub-agent specs | "Continual Harness": "small, evidence-backed updates" to prompts, memories, skills; snapshots + rollback | `/refine` **manual**; base prompt fixed; tools not refined; no benchmarks. [GitHub](https://github.com/PrimeIntellect-ai/prime-agent) |
| **dsh** minimal | Preset yes | `cordis_*` plugins | No | Off, not persisted (2nd) |
| **Self-Harness** | Starts minimal | Edits harness | Yes, gated | Offline; needs verifier suite |
| **AHE** (NexAU) | No | Tools, skills, middleware | Yes | Offline, TB2-driven (2nd) |
| **EvoSkill** | Add-on | Validated skills | No | Not a harness |
| [opencode-self-improving-skills](https://github.com/okdk7788/opencode-self-improving-skills) | Plugin | Hermes-style skills | GEPA-style claimed | Unverified (2nd) |
| [UniM0cha](https://github.com/UniM0cha/self-improving-skills) / [unisone](https://github.com/unisone/self-improving-skills) | Claude Code plugins | SKILL.md via hooks (Observe → Inspect → Amend → Evaluate) | No | Unverified (2nd) |
| deepseek-auto-evolving-harness | Self-built | — | Done by Claude Code | External agent, self-reported (2nd) |
| **Ouroboros** | ? | Via reviewed commits | Yes | No repo |
| **SICA** | No | Invents tools | Edits own prompts/code | ~$7k/run, offline |

- Related: [awesome-agent-evolution](https://github.com/EvoMap/awesome-agent-evolution); [agent-beacon](https://github.com/Asymptote-Labs/agent-beacon) (cross-harness memory). (2nd)
- **Closest:** by design, Pi + Live-SWE-agent nudge + Hermes persistence (unbuilt); by mechanism, Prime Agent; by automation, Self-Harness.
- **Open niche:** (1) Pi-scale harness; (2) self-written tools that **persist** behind a validation gate; (3) prompt deltas learned **online from real use**; (4) token cost in acceptance (like SICA); (5) rollback (git like AHE, snapshots like Prime).
- **The hard part is the evaluator.** Every credible system had an automatic verifier; a personal CLI has only weak signals (corrections, test results, retries, tool errors).
- Not checked: plugin quality; Pi extensions like `@josephakern/pi-memory` ([doc](https://cdn.jsdelivr.net/npm/@josephakern/pi-memory@0.3.0/docs/research/03-prior-art.md)); Hermes self-evolution stars (3.6k vs 5.2k) and date (mid-May vs 2026-06-06) conflict; Goose, OpenHands, Aider, OpenCode not searched.

---

## 5. What actually works?

| Rank (low-budget, API-only) | Evidence | Catch |
|---|---|---|
| 1. Runtime tools + per-step reflection nudge | +3 to +5 pp on Verified for +$0.01 to +$0.12/issue | Strong models only; not persisted |
| 2. Failure-driven skill/playbook deltas, verifier-gated | Letta, EvoSkill, ACE, Self-Harness | Needs reliable feedback |
| 3. Plain episodic memory | Narrow-domain gains (Reflexion, AWM, ExpeL) | Task gains unmeasured; drift risk |
| 4. Offline code self-rewriting | DGM, SICA, HGM, AHE | Costly, benchmark-bound, matched by better models |

**Code evolution**
- Code is the largest search space, but needs an automatic fitness measure and lots of compute. [Weng](https://lilianweng.github.io/posts/2026-07-04-harness/)
- AHE's TB2 gain transferred only +0.4 pp to SWE-bench.
- HN on DGM: agent logs in the reward "does sound like overfitting"; human benchmarks cap progress. Polyglot subset 38.0% fell to 30.7% on full set. (2nd) [HN](https://news.ycombinator.com/item?id=44174856), [summary](https://4m4.it/posts/darwin-godel-machine/index.html)
- Poisoned benchmarks are an attack surface: [arXiv 2609.17817](https://arxiv.org/pdf/2609.17817), [EVOMAL 2608.25776](https://arxiv.org/pdf/2608.25776). (titles only)

**Prompts and skills**
- Prompt-only evolution is weak on coding (AHE −2.3 pp). Self-Harness gains came mostly from *model-specific instructions*.
- "most harness edits memorize specific fixes rather than distilling general strategies" — source paper unidentified. (2nd) [see 2608.08466](https://arxiv.org/pdf/2608.08466)
- Memory needs filtering; noisy logs or bad tests store harmful experience. [survey](https://arxiv.org/html/2608.03392v2)

**Model capability**
- **"Harness Updating Is Not Harness Benefit"** (arXiv 2605.30621, EMNLP 2026): writing updates is flat across sizes (a 9B model's skill resembled Opus 4.6's; ~3.1-point spread). Benefit is uneven: weak models little, mid-tier most, strong less. [ACL](https://aclanthology.org/2026.emnlp-main.2326/)

**What makes edits stick**
- AHE: one failure → one component; layered trace access; each edit a testable prediction naming at-risk regressions; read-only evaluator.
- Accept only with no regression on held-in *and* held-out (Self-Harness) or on fresh data (2610.18813).
- Weng's 7 bottlenecks: weak evaluators, memory lifecycle, lost negative results, diversity collapse, reward hacking, long-term success unmeasured, human role. "Evaluators and permissions should sit outside the evolving loop."
- Survey open problems: reproducibility, contamination, overfitting, reversibility, **harness bloat**, specialization.
- Gains are perishable: Weng expects many to be absorbed into future models; the tool/context interface remains.

**Tokens**
- Cost falls when it's in the objective: SICA $1.91 → $1.70/problem, AHE −12% tokens, Letta −15.7% cost.
- Products cap always-loaded memory: Claude 200 lines / 25KB; Replit ~4,000 tokens; Amp shows only skill name + description.

**Implications**
- Adding tools and prompt edits is cheap; **proving they helped is the expensive part.**
- Needed: a small private regression set (replayable tasks with tests), rollback, and a size budget against bloat.

**Open gaps**
- No head-to-head test of all four mechanisms; AHE vs ACE margin not retrieved.
- No independent replication of any headline number; most 2026 results are single-lab preprints.
- No long-run personal-use data except Ouroboros' self-reported 161 days.
- No measure of token overhead from always-on learning loops, and no coding benchmark for any shipped memory feature.
- Most repo stars/commit dates not retrieved (API rate limit). ADAS/Gödel Agent full papers and survey past 100K chars not read.
