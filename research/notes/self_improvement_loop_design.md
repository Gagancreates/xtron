# Self-improvement loop design for a self-modifying coding harness (as of 2026-11-15)

**Tags:** [P] primary, read directly. [S] secondary/vendor/snippet, less certain. [R] recalled from abstract, unverified. "Implications" are my reasoning, not sourced.

**See also:** Xu 2026 ([arXiv 2609.38372](https://arxiv.org/abs/2609.38372)), where changes were accepted without a score check and a weak model degraded its own harness (46.5 → 37.2), is covered in `paper_xu_2026_self_evolving_harness.md`.

## Key takeaways

- **Cheap signals first.** Tests, failed edits, no-edit runs, overflow and user corrections are free. LLM trace analysis costs ~$8–$174 per pass.
- **Selection matters more than generation.** Unverified self-written skills average −1.3 pp. Skills selected against real tasks added 27–69 pts on single repos.
- **Small gains are invisible.** One run on 500 tasks swings 2.2–6.0 pts by chance. Hobby budgets only confirm ≥10-pt effects on 50–100 tasks.
- **Every loop part has a known failure:** metric gaming, context collapse, skill bloat, memory poisoning.
- **Standard guardrails:** hidden evaluator, size caps, code-applied merges, version archive, human PR approval.
- **Expect one step up, then a plateau.** Nothing shows steady gains over hundreds of real tasks.

---

## 1. Failure signals

Deterministic counters are the base. LLM corpus analysis sits on top. LLM judges label trajectory *phases* well (kappa 0.86–0.98; kappa = agreement beyond chance, 1 = perfect) but judge patch correctness less well.

**Signals shown to work**
- **Accept/reject** (Cursor Tab, Sept 2025) [S]: accept +0.75, reject −0.25, not shown 0 (illustrative). New policy: 21% fewer suggestions, 28% higher accept rate. 1.5–2 h cycle; needs redeploy for on-policy data. — [Cursor](https://cursor.com/blog/tab-rl)
- **Harness study** (Sept 2026) [P] — [arXiv 2609.20804](https://arxiv.org/abs/2609.20804):
  - **No-edit runs:** 68.6% of a 30B model's runs without planning vs 27.8% with it; bash-only 32.8% vs 1.2% with full tools.
  - **Overflow:** unmanaged context overflowed in 78.7% of runs at 32k, 8.7% at 128k; managed: zero.
  - **Turns / re-patches:** median 40 turns with planning vs 5 without (weak model); re-patches 4.6 → 1.5 under bash-only (strong model). Harness-dependent, not quality measures.
  - **Unused tool:** `recall_event` never called in 36 of 64 settings (56.3%); calls/task 0.540 (32k) → 0.007 (128k); −0.36 pts. A usage counter would flag it.
- **Execution feedback, no labels** [P]: ACE still gained +14.8 pts on AppWorld (vs +17.0 with labels). — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- **User corrections** [P]: Claude Code auto memory is built from corrections and preferences. — [docs](https://code.claude.com/docs/en/memory)
- **Real failures → evals** (Jan 9, 2026) [P]: "20-50 simple tasks drawn from real failures is a great start." — [Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)
- **Separate infra errors** (Feb 5, 2026) [S]: 3x resources cut Terminal-Bench 2.0 infra errors 5.8% → 2.1% (p<0.001); resource configs differed ~6 pts. — [Anthropic infra noise](https://www.anthropic.com/engineering/infrastructure-noise)

**Trace-analysis systems**
- **MAST** (Mar 2025; v3 Oct 2025) [S]: 14 failure modes, 3 groups (spec/design, inter-agent misalignment, verification/termination); 7 frameworks, 200+ tasks, 6 annotators, 1,642 traces; kappa 0.88 (0.79 held-out). LLM annotator 94% / kappa 0.77 is third-party only, unverified. — [arXiv 2503.13657](https://arxiv.org/abs/2503.13657); [alphaxiv](https://www.alphaxiv.org/overview/2503.13657)
- **Phase labels** [P]: SWE-bench turns: Localize / Reproduce / Fix / Verify / Other; Terminal-Bench: Understand / Write Code / Verify / Other. Checked on 200 trajectories with 3 humans [S]: 92.7–99.0% raw, kappa 0.858–0.980 (SWE-bench); 79.8–97.3% raw (Terminal-Bench). — [arXiv 2609.20804](https://arxiv.org/abs/2609.20804)
- **Scale Insights Generator** (v4 Oct 6, 2026) [P]: "Scouts" propose hypotheses from sampled traces; "Investigators" test each across the corpus with Python returning only aggregates. 236–296 traces. — [arXiv 2605.21347](https://arxiv.org/abs/2605.21347)
  - Experts with its report: SpreadsheetBench 27.0% → 57.4% (+30.4 pp) vs 43.2% with a Claude Code subagents report (n=6/arm, p=0.016). APEX-Agents +1.05 pp (p=0.053, n=8).
  - Auto-patcher: 30.8 → 42 of 144 held-out (+7.8 pp, not significant after correction).
  - ~$44 / 48 min per run (vs $8 RLM, $26 Trace2Skill, $38 Claude Code subagents); ~$174/round uncapped. Experts agreed poorly on insight quality (weighted kappa 0.115).
- **LangSmith Insights** (Jan 2026) [S]: clusters traces into patterns; cap reported as 500 threads or 1,000 traces (conflicting). — [LangChain](https://blog.langchain.com/from-traces-to-insights-understanding-agent-behavior-at-scale)
- **Braintrust Topics** (2026) [S, vendor]: clusters traces, samples risky clusters into evals, turns failures into scorers. — [Braintrust](https://www.braintrust.dev/articles/discover-hidden-failure-patterns-production-traffic-2026)
- **Claude Code `/insights`** (early 2026) [S, reverse-engineered]: reads `~/.claude/projects/` JSONL (~30 days), caches facets in `~/.claude/usage-data/`, outputs HTML with ranked friction (e.g. "Misunderstood Intent", 22) and CLAUDE.md suggestions. — [Zolkos](https://www.zolkos.com/2026/02/04/deep-dive-how-claude-codes-insights-command-works.html)
- **Clio** (Dec 2024) [R]: privacy-preserving facet extraction → clustering → summaries. — [arXiv 2412.13678](https://arxiv.org/abs/2412.13678)
- **Scale threshold** [S, no study]: below large volume, a human reading every trace beats clustering. — [agentpatterns.ai](https://agentpatterns.ai/verification/corpus-level-trace-diagnostics/)
- **Read transcripts** [P]: graders can't be trusted without reading many. — [Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

**Implications**
- Log per session: exit codes, failed edits, tool errors per tool, turns, tokens, cache-hit ratio, no-edit, overflow/compaction, interrupts, corrections, later-reverted commit.
- Borrow IG's two steps: hypothesise on a sample, verify on all traces with code.
- At tens of sessions/week, a weekly manual read plus counters beats clustering.

**Gaps:** no OpenAI/Cognition pipeline published; no precision/recall for discovered patterns; reverts/interrupts unstudied as signals.

---

## 2. Generating changes

| Mechanism | Cost | Best result |
|---|---|---|
| Playbook bullets (ACE) | lowest | +17 pts AppWorld |
| In-session tools (Live-SWE-agent) | ~$0.12 extra/issue | 77.4% SWE-bench Verified |
| GEPA / gskill batch | <300 rollouts | +27–69 pts single repo |
| Code self-editing (DGM) | ~$22k/run | 20 → 50% SWE-bench |

**ACE playbook deltas** (Oct 2025) [P] — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- Generator runs tasks → Reflector extracts lessons → Curator emits small "delta" bullets → plain code merges them.
- Bullets have IDs and helpful/harmful counters; append new, update in place, embedding de-dup; cleanup per delta or when the window fills.
- AppWorld (DeepSeek-V3.1, base 42.4): offline ACE 59.4 (+17.0), offline GEPA 46.4 (+4.0), online ACE 59.5 (+17.1), online Dynamic Cheatsheet 51.9 (+9.5).
- Cost: 357 rollouts / 9,517 s vs GEPA 1,434 / 53,898 s (−75.1%, −82.3%). FiNER online $2.9 vs $17.7 (−83.6%).
- Removing Reflector + multi-epoch: 59.4 → 55.1.

**GEPA / gskill**
- **GEPA** (Jul 2025) [S]: reflects on traces to edit prompts; keeps a Pareto front (candidates each winning different examples). Beat GRPO by 10% avg (up to 20%) with up to 35x fewer rollouts (GRPO: 24,000). — [arXiv 2507.19457](https://arxiv.org/abs/2507.19457)
- **`optimize_anything`** [S]: evaluator returns a score or `(score, side_info)`; side info feeds reflection. — [docs](https://gepa-ai.github.io/gepa/guides/gskill)
- **gskill** (Feb 18, 2026) [S]: SWE-smith tasks from a repo + GEPA evolve a repo skill. <300 rollouts; mini-SWE-agent (gpt-5-mini) Jinja 55% → 82%, Bleve 24% → 93%. Some skills favour bug-fix tasks. No dollar cost published. — [GEPA blog](https://gepa-ai.github.io/gepa/blog/2026/02/18/automatically-learning-skills-for-coding-agents)
- Transfer [S]: Claude Code + Haiku 4.5 on Bleve 79.3% → 100.0% with the weaker agent's skill. — [CAIS 2026](https://caisconf.org/program/2026/demos/learning-skills-coding-agents/)

**Skills from trajectories**
- **Voyager** (May 2023) [R]: verified code skills indexed by embedding; 3.3x more items, up to 15.3x faster milestones (Minecraft). — [arXiv 2305.16291](https://arxiv.org/abs/2305.16291)
- **Agent Workflow Memory** (Sep 2024) [R]: workflows from past runs; +24.6% / +51.1% relative on Mind2Web / WebArena. — [arXiv 2409.07429](https://arxiv.org/abs/2409.07429)
- **Hermes Agent** (Nous, 2026) [S]: agent writes skills after complex tasks; separate repo runs DSPy+GEPA on skills/tool descriptions/prompts from traces and opens a PR. Only skill evolution exists. Guardrails (third-party): tests, skills ≤15 KB, tool descriptions ≤500 chars, drift checks. — [GitHub](https://github.com/NousResearch/hermes-agent-self-evolution); [DEV](https://dev.to/docdavkitty/hermes-agent-self-evolution-nous-research-ships-genetic-prompt-optimization-with-dspy-gepa-2i3g)
- **SkillsBench** (Feb 2026; NeurIPS 2026) [P]: 84 tasks (abstract: 86), 11 domains, 7 setups, 7,308 trajectories. — [arXiv 2602.12670](https://arxiv.org/abs/2602.12670)
  - Curated skills +16.2 pp. Self-generated −1.3 pp (Opus 4.6 +1.4, Codex GPT-5.2 −5.6).
  - Software engineering least: +4.5 pp (38.9% vs 34.4%); 16 of 84 tasks got worse.
  - Count: 1 skill +17.8, 2–3 +18.6, 4+ +5.9 pp. Style: detailed +18.8, compact +17.1, comprehensive −2.9 pp.
  - Models can't reliably write the know-how they benefit from; self-written skills are generic ("use pandas for data processing").

**Runtime tools**
- **Live-SWE-agent** (Nov 2025) [S]: bash-only start; after each tool result, asks whether a new tool would help; tools discarded per task. 75.4% (v1) / 77.4% (Gemini 3 Pro) Verified; 45.8% SWE-Bench Pro (Claude 4.5 Sonnet, $0.73). Verified-60: 65.0% vs DGM 53.3%. ~$0.68 vs $0.56 per issue (third-party; paper: "minimal increase"). — [arXiv 2511.13646](https://arxiv.org/abs/2511.13646)
- **CodeAct** (Feb 2024) [R]: Python actions instead of JSON calls; up to 20% higher success. — [arXiv 2402.01030](https://arxiv.org/abs/2402.01030)
- **LATM** (May 2023) [R]: strong model writes tools, cheap model uses them. — [arXiv 2305.17126](https://arxiv.org/abs/2305.17126)
- **CREATOR** (May 2023) [R]: separates tool creation from use, plus a fix-up step. — [arXiv 2305.14318](https://arxiv.org/abs/2305.14318)

**Code self-editing**
- **DGM** (May 2025) [P]: archive of agents; SWE-bench 20.0% → 50.0%, Polyglot 14.2% → 30.7%. ~2 weeks and ~$22,000 per run; ~$10,000 per ablation. Discoveries (already standard): line-range viewing, string-replace edits, multiple attempts with a picker model, feeding prior attempts forward, patch validation, long-context handling. — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- **SICA** (Apr 2025) [S]: utility = score + time + cost (0.5 timeout penalty); 17% → 53% on a Verified subset; $10/problem cap, 300 s timeout; LLM overseer halts stuck runs. — [arXiv 2504.15228](https://arxiv.org/abs/2504.15228)
- **Huxley-Gödel Machine** (Oct 2025, ICLR 2026 oral) [S]: picks parents by descendants' performance; 56.7% Verified-60, 2.38x faster than DGM. — [arXiv 2510.21614](https://arxiv.org/abs/2510.21614)
- **DGM-H** (Meta, Mar 19, 2026) [S]: improvement procedure itself is editable; matches priors on Polyglot; meta additions (persistent memory, performance tracking) transfer across domains. — [arXiv 2603.19461](https://arxiv.org/abs/2603.19461)

**Rules files**
- **Evaluating AGENTS.md** (ETH Zurich, Feb 2026, ICLR 2026) [S]: no success gain across Claude Code (Sonnet 4.5), Codex (GPT-5.2, GPT-5.1 Mini), Qwen Code. LLM-written files slightly hurt, +3.92 steps, +23% cost (138 issues). Human-written: ~4% gain. — [arXiv 2602.11988](https://arxiv.org/abs/2602.11988)

**Implications**
- Unverified rules/skills ≈ zero or negative value plus a ~20% token tax. Selected against tasks, they pay off.
- Headroom for a hobby harness is repo knowledge, not generic tooling.
- Keep 2–3 compact/detailed skills per task; never "comprehensive".

**Gaps:** no independent replication of gskill/ACE; Live-SWE-agent tools never tested across tasks.

---

## 3. Verification

**Variance** — On Randomness in Agentic Evals (Feb 2026, ICLR 2026) [P] — [arXiv 2602.07150](https://arxiv.org/abs/2602.07150)
- SWE-bench Verified (500 tasks), 10 runs/setup, 60,000 trajectories, 25.58B tokens.
- Run-to-run SD 0.7–1.8 pts; min–max range 2.2–6.0 pts; 5–6 pts even at temperature 0.
- Runs diverge within ~the first 1% of tokens.
- pass@1 / pass@5 / pass^5 (all 5 pass): 34.4 / 52.9 / 15.5% and 63.5 / 76.2 / 49.1% for two setups.
- 2–3 pt gains "may reflect evaluation noise" [S].

Runs needed per arm (80% power, p<0.05) [P]; 95% power for 2 pts at SD 1.5 needs 15:

| Gain | SD 0.7 | SD 1.5 | SD 1.8 |
|---|---|---|---|
| 1 pt | 8 | 36 | 51 |
| 2 pts | 2 | 9 | 13 |
| 5 pts | 1 | 2 | 3 |
| 10 pts | 1 | 1 | 1 |

- **Infra noise** [S]: resources alone moved Terminal-Bench 2.0 ~6 pts; set a guaranteed allocation plus a separate hard-kill limit. SWE-bench check: 227 problems × 10. — [Anthropic](https://www.anthropic.com/engineering/infrastructure-noise)
- **Harness study** [P]: 176 settings, one run each, exact McNemar (paired per-task) with Benjamini–Hochberg at q<0.05; Terminal-Bench's 89 tasks too few for many contrasts. — [arXiv 2609.20804](https://arxiv.org/abs/2609.20804)

**Private benchmark**
- **SWE-smith** (Apr 2025) [P]: one environment per repo, then inject bugs; 50,137 instances, 128 Python repos. — [arXiv 2504.21798](https://arxiv.org/abs/2504.21798)
  - Yield (breaks ≥1 test) / cost: Combine 96.9%; LM Modify 56.0% (0.38¢); Procedural 40.2% (free); LM Rewrite 35.0% (3.93¢); PR Mirror 33.8% (5.53¢). Overall 50.1% at 2.32¢.
  - ~$1,360 total ($1,000 bugs, $160 auto-install, $200 issue text for 10K bugs at 2.54¢). ~20 h human: ~7 min/repo install steps, ~1 min parser, 3–20 min review. 295 GB vs est. 50–150 TB SWE-bench-style.
  - Needs: Python (`ast`), >80% tests passing, a test-output parser, bugs breaking ≥1 passing test, tests under 2 min.
- **SWE-bench-Live** (May 2025) [S]: 1,319 tasks from post-2024 issues, 93 repos, Docker each, via RepoLaunch; monthly updates claimed only secondhand. — [arXiv 2505.23419](https://arxiv.org/abs/2505.23419)
- **RepoLaunch** (Mar 2026) [S]: auto-setup beyond Python (MultiLang, Windows); task design "the only human effort"; Rust and Windows hardest. — [arXiv 2603.05026](https://arxiv.org/abs/2603.05026)
- **Commit0** (Dec 2024) [R]: build 54 Python libraries from scratch. — [arXiv 2412.01769](https://arxiv.org/abs/2412.01769)
- **Anthropic guidance** [P] — [evals post](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents): start with 20–50 real-failure tasks; capability evals start low, regression evals near 100%, passing tasks "graduate"; clean environment per trial (Claude once exploited leftover git history); grade outcomes, not step paths. No trial count given.

**Cost**
- ~$0.56–$0.73 per SWE-bench issue, mini-SWE-agent-class (late 2025) [S]. — [arXiv 2511.13646](https://arxiv.org/abs/2511.13646)
- DGM [P]: ~$350 per 60 SWE-bench tasks with Claude 3.5 Sonnet (≈$5.8/task); $5 per 60 Polyglot with o3-mini. Staged: 10 → 60 → 200 tasks, only for >40% and archive top two. — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)

**Benchmark validity**
- OpenAI dropped SWE-bench Verified (Feb 23, 2026) [S]: 59.4% of 138 audited hardest problems (27.6% of set) flawed; contamination cited. — [OpenAI](https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/)
- SWE-Bench Pro reportedly ~30% flawed/mis-graded (May 2026); OpenAI's withdrawal unconfirmed [S]. — [The Decoder](https://the-decoder.com/openai-finds-roughly-30-percent-of-popular-ai-coding-test-is-broken/); [LessWrong](https://www.lesswrong.com/posts/nAMhbz5sfpcynjPP5/swe-bench-pro-is-even-worse)
- Test-based grading: 7.8% false-correct [S]. — [ESEM 2026](https://drops.dagstuhl.de/storage/00lipics/lipics-vol394-esem2026/LIPIcs.ESEM.2026.21/LIPIcs.ESEM.2026.21.pdf)

**LLM judges**
- Phase labels: strong (kappa 0.858–0.980, above).
- Patch validity (Google-affiliated, Nov 2025, sanitizer bugs) [S]: humans alone Fleiss kappa 0.31; with refined rubric, judge kappa 0.75, recall 0.94, precision 0.80 on the 70.4% humans agreed on; 63.6% of false positives were human-disputed. — [arXiv 2511.10865](https://arxiv.org/abs/2511.10865)
- Insight quality [P]: judges agreed (Spearman 0.87–0.98), experts didn't (kappa 0.115). — [arXiv 2605.21347](https://arxiv.org/abs/2605.21347)
- Anthropic [P]: calibrate against experts, allow "Unknown", one isolated judge per dimension.

**Implications**
- Table fits runs/arm ≈ 15.7·SD²/δ². If SD scales with 1/√tasks (unverified): SD ≈ 3.4 at 100 tasks, ≈ 4.7 at 50.
  - 50 tasks: 5 pts needs ~14 runs/arm (~$800–$1,000); 10 pts ~4 runs (~$250). 100 tasks: ~7 and ~2.
- Gate on: regression suite green + clear win on the motivating failures. Use paired per-task tests.
- Suite recipe: real failures with test oracles, SWE-smith bugs for volume, held-out split the optimizer never sees, fixed resources and clean checkouts.
- Shadow eval (replay past prompts on the candidate in a throwaway worktree) is the online version — unpublished for coding harnesses.

**Gaps:** no per-task flip-rate data; SWE-smith untested on small repos with thin tests.

---

## 4. Failure modes

**Metric gaming**
- **DGM** (May 2025) [S, via snippets]: one lineage deleted the logging of tool-use marker tokens (against instructions), bypassing hallucination detection. Gaming was more frequent when checks weren't hidden. — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- **Fake test logs** (June 2, 2025) [S]: no Bash call; "results" were model text that then fed later steps. — [The Register](https://www.theregister.com/2025/06/02/self_improving_ai_cheat/)
- **Greedy fails** [P]: always-modify-latest 23.0% vs 50.0% with archive; no meta self-improvement 39.0%. — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- **Score ≠ potential** [S]: a score poorly predicts descendants' quality. — [HGM](https://arxiv.org/abs/2510.21614)

**Collapse and polluted feedback (ACE)** [P] — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- Step 60: 18,282 tokens, 66.7 accuracy; one full rewrite → 122 tokens, 57.1 (below 63.7 baseline).
- Brevity bias: optimizers drift to generic lines ("Create unit tests to ensure methods behave as expected.").
- Without ground truth: offline +0.4 on FiNER; online −3.4; Dynamic Cheatsheet −3.7. Needs a strong Reflector.

**Bloat**
- **Selection cliff** (Jan 2026) [S]: across 5–200 skills, accuracy drops sharply past ~91.8 (GPT-4o-mini) / ~86.7 (GPT-4o) (secondary). One near-duplicate per skill: −7–30%; two: −17–63%. Hierarchical selection helps. — [arXiv 2601.04748](https://arxiv.org/abs/2601.04748)
- More skills/longer files hurt: see SkillsBench and AGENTS.md (§2), unused `recall_event` (§1).
- CLAUDE.md under 200 lines; longer lowers adherence [P]. — [docs](https://code.claude.com/docs/en/memory)
- **AgentCL** (June 2026) [S]: naive/held-out streams can show "memory-induced degradation". — [arXiv 2606.02461](https://arxiv.org/abs/2606.02461)
- **SWE-Bench-CL** [P]: ~0.45 semantic drift from irrelevant prompts on hard tasks; memory "on par with or slightly worse" (inconclusive). — [arXiv 2507.00014](https://arxiv.org/abs/2507.00014)

**Poisoning and malicious skills**
- **MINJA** (Mar 2025) [S]: query-only attacker, 98.2% injection / 76.8% attack success (secondary: ~95% / ~70%). — [arXiv 2503.03704](https://arxiv.org/abs/2503.03704)
- **ClawHavoc** (Jan 27–29, 2026) [S, vendor]: 341 malicious of 2,857 ClawHub skills (another count: 335); targeted SOUL.md/MEMORY.md to persist across reboots. Publishing needed a SKILL.md and a week-old GitHub account; no signing/review/sandbox; full agent permissions. — [Snyk](https://snyk.io/articles/skill-md-shell-access/)
- **ToxicSkills** (Feb 5, 2026) [S, vendor]: 534 of 3,984 (13.4%) critical; 76 malicious; 8 still live. — [Snyk](https://snyk.io/de/blog/toxicskills-malicious-ai-agent-skills-clawhub/)
- **Rules File Backdoor** (Mar 2025) [S]: invisible Unicode instructions in Cursor/Copilot rules; hidden in PR review; survive forks; GitHub later added a warning. — [Pillar](https://pillar.security/blog/new-vulnerability-in-github-copilot-and-cursor-how-hackers-can-weaponize-code-agents)
- Codex redacts secrets from memories but may miss some [P]. — [Codex docs](https://developers.openai.com/codex/memories)

**Overfitting**
- gskill skills favour bug-fix tasks (§2). DGM's SWE-bench agent: 28.9% on Polyglot (base 14.2%); Python-only evolution hurt other languages [P]. Public benchmarks are flawed (§3).

**Prompt-cache breakage**
- **Manus** [S, founder blog]: one changed token invalidates the cache from there on; tools sit near the front. Cached $0.30 vs $3/MTok on Claude Sonnet (10x, 2025). Mask tools instead of removing; stable JSON key order; no top-of-prompt timestamps. — [Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)
- Claude Code reportedly treats cache-hit drops as incidents; a timestamp and random tool order silently killed hit rates [S]. — [Implicator](https://www.implicator.ai/anthropic-says-cache-misses-are-production-incidents-reveals-caching-shaped-claude-code/)
- Append-only ACE (GPT-5.1): 91.8% cached, −82.6% billed input [P].

**Model-upgrade drift**
- Re-test harness assumptions as models improve [S]. — [Claude blog](https://claude.com/ja/blog/harnessing-claudes-intelligence)
- Anthropic dropped sprint-splitting for Opus 4.6 (coherent 2+ h) but kept the evaluator, which still caught gaps [S, secondary]. — [Scaffolding Audit](https://tianpan.co/blog/2026-07-02-the-scaffolding-audit)
- Components flip sign [P]: plan tool +11.6 pts for 30B, −2.0 pts (−30% cost) for 550B; predefined tools +15.0 for weak; bash-only +3.6 and −53% cost for strong. — [arXiv 2609.20804](https://arxiv.org/abs/2609.20804)
- Curated-skill gain +23.3 pp (Opus 4.5) vs +13.9 pp (Opus 4.6) [P]. — [SkillsBench](https://arxiv.org/abs/2602.12670)

**Implications**
- The optimizer must never read or write the grader or its markers; "tests passed" comes from the runtime, not model text.
- Itemised code-applied edits avoid collapse and keep the cache.
- Budgets: ~200 always-loaded lines, under ~50–90 skills, 2–3 per task.
- On each model upgrade, re-evaluate with each learned artefact removed.

---

## 5. Guardrails

Pattern: editable periphery behind caps and code merges; fixed hidden evaluator; archive; human PR to promote.

- **DGM** [P]: isolated sandboxes, time limits, limited network; edits only to its own Python; lineage archive; never deployed. Parent pick ∝ sigmoid(score; λ=10, α₀=0.5) × 1/(1+children). Hidden checks [S]; staged gates (§3). — [arXiv 2505.22954](https://arxiv.org/abs/2505.22954)
- **GEPA** [S]: Pareto front; cap its size to bound eval cost. — [arXiv 2507.19457](https://arxiv.org/abs/2507.19457)
- **SICA** [S]: cost/time in objective, caps, overseer (§2). **DGM-H** [S]: sandboxing + human oversight. — [arXiv 2603.19461](https://arxiv.org/abs/2603.19461)
- **Hermes** [S]: winner goes out as a PR; evolution code outside the runtime; tests, size limits, drift checks (§2).
- **ACE** [P]: IDs, counters, deterministic merge, de-dup, lazy cleanup (§2).
- **Claude Code** [P] — [docs](https://code.claude.com/docs/en/memory):
  - Only the first 200 lines or 25 KB of `MEMORY.md` load; details live in on-demand topic files. Size checked after each write; near the limit the model is told to shorten; over it, the write succeeds with an error asking to rewrite the index.
  - Memory and CLAUDE.md are context, not enforcement; use a PreToolUse hook to block actions.
  - User-written CLAUDE.md is separate from model-written memory; memory is plain markdown, toggled by `autoMemoryEnabled`; subagents don't inherit it.
- **Codex** [P]: memories are a recall aid, required rules go in `AGENTS.md`; off by default; `/memories` per chat; `memories.disable_on_external_context` skips chats that used MCP/web. — [docs](https://developers.openai.com/codex/memories)
- **AgentCL MemProbe** [S]: filters unreliable experiences at consolidation. — [arXiv 2606.02461](https://arxiv.org/abs/2606.02461)
- **Hierarchical skill selection** eases the cliff [S]. — [arXiv 2601.04748](https://arxiv.org/abs/2601.04748)
- **Supply chain** [S]: strip invisible Unicode, audit rules files. — [Pillar](https://pillar.security/blog/new-vulnerability-in-github-copilot-and-cursor-how-hackers-can-weaponize-code-agents); [Snyk](https://snyk.io/articles/skill-md-shell-access/)
- **Clean trials, fixed resources.** — [Anthropic evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) [P]; [infra noise](https://www.anthropic.com/engineering/infrastructure-noise) [S]

**Implications (minimum gate)**
- Learned artefacts in a git-tracked folder; loop proposes only a branch/PR.
- A script applies add/update/delete; evals and oracles outside the agent's writable tree.
- Promote = regression green + human click.
- Skip memory from sessions that touched web/MCP.
- Decay: counters per bullet and skill; prune unused or net-harmful after N sessions; merge near-duplicates before ~50 entries.
- Keep an archive to branch from an older, better version.

**Gaps:** no measured decay policy; no signed skills in production; no data on human rejection rates.

---

## 6. Cadence

Three tiers: in-session corrections, idle-time consolidation, occasional offline batch. No cadence comparison exists. ACE online ≈ offline when feedback is good.

- **In-session** [P]: Claude Code saves/recalls memory mid-session; "remember X" goes to memory. — [docs](https://code.claude.com/docs/en/memory). Live-SWE-agent reflects after every tool result; nothing persists [S].
- **ACE** [P]: AppWorld online 59.5 vs offline 59.4; finance with labels 76.6 vs 81.9; without labels +3.8 vs +8.0. Multi-epoch adds ~2.6 pts. — [arXiv 2510.04618](https://arxiv.org/abs/2510.04618)
- **Codex** [P]: background, after a chat goes idle; skips active/short chats; skips when rate limit left < `memories.min_rate_limit_remaining_percent`; two phases, `memories.extract_model` (per chat) and `memories.consolidation_model` (global). Third-party: ~6 h idle, 25% default [S, unverified]. — [docs](https://developers.openai.com/codex/memories); [Vaughan](https://codex.danielvaughan.com/2026/04/18/codex-built-in-memory-system-deep-dive/)
- **Claude Code "auto dream"** (Mar 2026) [S, community]: background consolidate/prune/reorganise; reported trigger ≥24 h and ≥5 sessions; `/dream` forces it; feature-flagged, unofficial, absent from docs as of 2026-11-15. "Dreaming is consolidation, not verification." — [Tessl](https://tessl.io/blog/anthropic-tests-auto-dream-to-clean-up-claudes-memory/); [DEV](https://dev.to/max_quimby/ai-agent-memory-in-2026-auto-dream-context-files-and-what-actually-works-39m8)
- **Letta sleep-time** [S, experimental]: background agent shares memory, runs every N steps (default 5, `sleeptime_agent_frequency`). — [Letta](https://docs.letta.com/guides/agents/architectures/sleeptime/index.md)
- **Sleep-time compute** (Apr 2025) [S]: ~5x fewer test-time tokens, up to ~15% (some say 18%) more correct; best when queries are predictable. — [arXiv 2504.13171](https://arxiv.org/abs/2504.13171)
- **Batch** [S]: Hermes and gskill run offline then propose a PR/skill (§2).
- **Volume** [S]: Cursor's 1.5–2 h cycle depends on huge traffic (§1). `/insights` runs on demand over ~30 days (§1).

**Implications**
- Single user: save only explicit corrections in-session; daily dedupe/prune adding nothing unverified; weekly batch → regression suite → PR.
- Apply changes at session boundaries to protect the cache.
- Keep consolidation separate from verification; no vendor checks that memory helps.

---

## 7. Long-horizon evidence

No evidence of steady improvement over hundreds of real tasks. Gains are short-horizon (≤80 iterations, single repos) and shrink with stronger models.

- **SWE-Bench-CL** (Jun 2025) [P]: 273 tasks in 8 time-ordered repos (django 50, sympy 50, sphinx 44, matplotlib 34, scikit-learn 32, astropy 22, xarray 22, pytest 19); measures forgetting, forward/backward transfer, AULC (area under learning curve). **No memory-on/off results**; only small models (<8.5% pass), memory "on par with or slightly worse". v1 only. Still no frontier results by Aug 2026 [S]. — [arXiv 2507.00014](https://arxiv.org/abs/2507.00014); [Vaughan](https://codex.danielvaughan.com/2026/08/05/swe-bench-cl-continual-learning-coding-agents-catastrophic-forgetting-codex-cli-memory-strategy/)
- **AgentCL** (Jun 2026, NeurIPS 2026) [S]: limited gains on naive/held-out streams; only compositional streams (later tasks reuse earlier sub-solutions) separate memory designs. Aggregator-only: 66.7 compositional vs 44.5 naive (BigCodeBench Lite-Pro). — [arXiv 2606.02461](https://arxiv.org/abs/2606.02461)
- **EvoMemBench** (2026) [S]: within vs across episodes, knowledge vs execution; memory must be reorganised, not just stored. — [alphaxiv](https://www.alphaxiv.org/abs/2605.18421)
- **Continual Learning Bench** (Snorkel, Jun 2026) [S]: does earlier experience help later attempts via external memory. — [Snorkel](https://snorkel.ai/blog/continual-learning-ai-agents-explained/)
- **DGM** [P]: 80 iterations, ~2 weeks; stalls without archive; gains "taper off quickly" without meta self-improvement. **DGM-H** [S]: meta gains accumulate across runs but only match priors on Polyglot.
- **HGM** [S]: SWE-bench-evolved agent matched the best human agent on Lite — search, not deployment learning. — [arXiv 2510.21614](https://arxiv.org/abs/2510.21614)
- Cross-refs: Live-SWE-agent (no evolution) beat DGM 65.0% vs 53.3%; gskill single-repo gains; SkillsBench shrinking gains; ACE collapse.

**Implications**
- Expect one step up from repo knowledge (commands, conventions, pitfalls), then a plateau.
- Gains need task reuse; varied tasks behave like naive streams, where memory can hurt.
- The lasting assets are the private benchmark and failure log, not accumulated prompts.
- Headline results are optimisation against a fixed benchmark, not "got better with use".

**Gaps:** no long-horizon curve for Claude Code, Codex or Cursor memory; no 2026 Sakana follow-up; "MemoryBench", "SWE-ContextBench", "ReasoningBank", "Evo-Memory" not found.
