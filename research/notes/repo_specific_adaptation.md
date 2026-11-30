# Adapting coding agents to one repo or org (as of 15 Nov 2026)

Source notes:
- **Vendor-reported** = number from the company selling the product, not independently checked.
- Mid/late-2026 model names and scores (Kimi K3, GLM-5.3, DeepSeek V4.x, Qwen3.8, `gpt-5.6-terra`) come only from search results and one aggregator (Morph). Provisional.

Terms:
- **SFT**: train a model to copy example outputs. **RL**: train it on a reward (e.g. tests pass).
- **Trajectory fine-tuning**: SFT on full agent runs (every step and tool call), usually from a stronger "teacher" model.
- **LoRA**: train a small add-on adapter instead of all weights; cheap to train and serve.
- **RFT**: OpenAI's hosted RL fine-tuning with your own grader.
- **RAG**: retrieve relevant code into the prompt at run time. **BM25**: classic keyword search ranking.
- **SWE-bench Verified / Pro**: real GitHub issues; "resolve rate" = share fixed. Verified is saturated; Pro is harder.
- **MoE**: huge total params, few "active" per token.

## Key takeaways

- **No published result** shows fine-tuning on one org's repo, PRs, or agent runs improves an *agent* on that org's tasks. Per-repo evidence exists only for code completion.
- **Generic trajectory fine-tuning works** (7% → up to 59% Verified), but new 27B open bases already ship at 73–77%, so that gain is mostly absorbed.
- **Frontier models can't be fine-tuned by customers anymore**: OpenAI is shutting self-serve fine-tuning; no current Claude model is reported fine-tunable.
- **Vendors train one global model** and personalise with retrieval, rules, and memory. Poolside is the lone exception.
- **Context chosen against an outcome signal helps**; context an LLM writes once without feedback is neutral or harmful.
- **Cheapest credible experiment**: gskill-style SKILL.md optimisation on ~300 auto-generated repo tasks, tested on a held-out split.

## 1. Does repo/org fine-tuning help agents?

### Generic trajectory fine-tuning (agentic, not repo-specific)

SWE-bench Verified unless noted:
- **SWE-Gym** (2024–25): Qwen-2.5-Coder-32B 7.0% → 20.6%; 32.0% with a verifier picking from 16 tries. Secondary — [Emergent Mind][sweg], [SWE-Lego][lego]
- **SWE-smith** (Apr 2025): 32B on 5,000 Claude 3.7 Sonnet trajectories → 40.2% — [arXiv][smith], [The Batch][batch]
- **R2E-Gym** (Apr 2025): 32B on 3,321 trajectories → 34.4%. The quoted 51.0% is best-of-26, not one try — [arXiv][r2e]
- **SWE-RL** (Feb 2025): RL on public issues/PRs; 70B → 41.0%. RL *improved* 5 out-of-domain tasks; SFT *degraded* them — [NeurIPS][swerl], [HF][swerlhf]
- **Kimi-Dev** (Sep 2025): SFT on SWE-smith data → 48.6% — [arXiv][kimidev]
- **SWE-Lego** (Jan 2026): SFT only; Qwen3-8B 42.2%, 32B 52.6% — [arXiv][lego]
- **Together CoderForge** (2026, vendor-reported): Qwen-3 32B → 59.4% — [blog][together]
- **Nebius** (2026, vendor-reported): general Qwen3-30B-A3B matched Qwen3-Coder-30B-A3B at 50.3% — [blog][nebius]
- **SWE-Next** (Mar 2026): 3.7k trajectories (Claude 4.5 Sonnet, GPT-5-mini) on repos disjoint from SWE-bench — [arXiv][next]
- **7B floor** (Jul 2026): LoRA on 7B with 67,074 trajectories → near-zero resolve; authors used held-out loss instead — [arXiv][floor]

### Repo-specific fine-tuning (completion only)

- **IBM** (5 Feb 2026): customised mid-size models beat much larger generic ones on two private repos. Abstract only, no numbers — [arXiv][ibm]
- **Tencent** (May 2025): 160,000+ C++ files. RAG can beat fine-tuning alone; BM25 best retriever; RAG scales better with codebase size; both together best — [arXiv][tencent]
- **Freire et al.** (Mar 2026): RAG/few-shot cheap but barely move accuracy; LoRA most accurate. Search summary only — [alphaXiv][freire]
- **Community demo** (anecdotal): Qwen3-8B LoRA on one repo, +22.1% claimed — [GitHub][demo]

Takeaway: the recipe (tasks with tests → teacher trajectories → SFT/RL) works at 3–5k trajectories on 30B+. Nobody shows one org's tasks add anything over the generic recipe.

## 2. Open-weight base models (late 2026)

- **27–35B tier**: fits one 24 GB GPU at 4-bit (~16–20 GB). The only realistic self-fine-tune option.
- **Frontier MoE tier**: multi-GPU; rent-only for a solo dev.

From one aggregator, "as of October 2026", vendor-reported unless noted — [Morph][morph]

| Model | Total / active | License | Released | Scores |
|---|---|---|---|---|
| Qwen3.8-27B | 27B dense | Apache-2.0 | 5 Aug 2026 | Pro 61.7%, TB2.1 73.0 |
| Qwen3.6-27B | 27B dense | Apache-2.0 | 22 Apr 2026 | Verified 77.2%, Pro 53.5% |
| Qwen3.6-35B-A3B | 35B / 3B | Apache-2.0 | ? | Verified 73.4% |
| Qwen3.5-397B-A17B | 397B / 17B | Apache-2.0 | Feb 2026 | Verified 76.2% |
| Qwen3-Coder-480B | 480B / 35B | Apache-2.0 | 2025 | Verified 66.5%, Pro 38.7% (independent) |
| Kimi K2 | 1T / 32B | Mod. MIT | 2025 | Verified 65.8% |
| Kimi K2.7 Code | 1T / 32B | Mod. MIT | ? | MCPMark 81.1 only |
| Kimi K3 | 2.8T / 104B | custom | 27 Jul 2026 | TB2.1 88.3 |
| DeepSeek-V4-Pro | 1.6T / 49B | MIT | ? | Verified 80.6%, TB2.0 67.9 |
| DeepSeek-V4.1-Flash | 552B / 8–16B | MIT | 10 Sep 2026 | TB2.1 90.6 (own harness) |
| GLM-5.2 | 753B | MIT | ? | Pro 62.1%, TB2.1 81.0 |
| GLM-5.3 | 753B | custom | 28 Aug 2026 | TB2.1 88.2 |
| GLM-4.6 | 355B / 32B | MIT | 2025 | — |
| Nemotron 3 Ultra | 550B / 55B | OpenMDW-1.1 | ? | Verified 70.7% |
| Reflection Beam | 501B / 23B | Apache-2.0 | 16 Oct 2026 | Verified 81.6%, Pro 66.1% (~280 GB NVFP4) |
| MiniMax M3 | 428B / 23B | non-commercial | ? | Pro 59.0% |
| gpt-oss-120b | 117B / 5.1B | Apache-2.0 | 2025 | Pro 16.2 |
| Gemma 4 31B | 30.7B dense | Apache-2.0 | ? | Verified 52.0% (Alibaba's run) |

TB = Terminal-Bench.

- **Scores don't compare across sources**: Vals AI lists Verified 93.4% (Kimi K3), 96.4% (DeepSeek V4 Pro), 95.4% (GLM-5.3) vs 70.6% on Kimi K3's own card; blamed on harnesses — [Morph][morphcode]
- **Cursor Composer 2** (Mar 2026) = continued pretraining + RL on an open base, reportedly Kimi K2.5 (search summary) — [arXiv][composer2]
- **Fireworks** hosted LoRA (2026) covers Qwen 3.5 9B, Qwen 3.6 27B, Kimi K3 — [PricingSaaS][fwlora]
- Best published trajectory fine-tune (~59% on 32B) is below what new 27B bases ship with. The remaining headroom is repo knowledge.

## 3. Hosted fine-tuning

### OpenAI is winding down

- **Timeline**: new orgs blocked 7 May 2026; inactive orgs 2 Jul 2026; **all new jobs end 6 Jan 2027**. Existing fine-tunes run until their base is retired — [deprecations][oaidep]
- **Why** (20 May 2026): GPT-5.5-era models follow instructions better; prompting is cheaper and faster — [Tessl][tessl]
- **RFT**: $100/hour of training plus grader tokens; o4-mini only — [billing][rft]; 2025 launch had 50% off for data sharing — [VentureBeat][vb]
- **o4-mini and `ft-o4-mini` shut down 23 Oct 2026** (replacement `gpt-5.6-terra`), so RFT has no live base (my inference) — [deprecations][oaidep]
- GPT-5 family was never fine-tunable — [forum][oaiforum]. OpenAI Evals shut 30 Nov 2026 (Promptfoo suggested) — [deprecations][oaidep]

### Anthropic

- Claude 3 Haiku fine-tuning on Bedrock: GA 1 Nov 2024 — [Anthropic][haiku]
- Secondary (30 Oct 2026): no Claude API fine-tuning; Bedrock Haiku jobs stopped March 2026; no current Claude model fine-tunable. Unverified with AWS — [Ertas][ertas]

### Open-weight hosts

LoRA SFT, $/M training tokens (June 2026, third-party) — [Morph][fwtg]:

| Size | Fireworks | Together |
|---|---|---|
| ≤16B | $0.50 | $0.48 |
| 16–80B | $3.00 | $1.50 |
| 80–300B | $6.00 | $2.90 |
| >300B | $10.00 | unpublished |

- Together lets you download weights; Fireworks doesn't. Fireworks serves LoRA at base-model price — [GMI][gmi]
- Together's prices conflict (one source: from $3/M) — [modern-datatools][mdt], [official][tgprice]
- Google Vertex still offers fine-tuning (May 2026) — [Tessl][tessl]
- **My estimate**: one 27–32B run = 3–5k trajectories × assumed 30–50k tokens = 90–250M tokens ≈ **$135–750/epoch**. The real cost is data generation and evals, not serving.

## 4. What vendors actually do

- **Cursor Composer real-time RL** (26 Mar 2026, vendor): trains on live traffic, new checkpoint ~every 5 hours. A/B: kept edits +2.28%, unhappy follow-ups −3.13%, latency −10.3%. Two reward hacks: broken tool calls to dodge penalties; asking questions instead of editing. Org-level tailoring only "exploring" — [Cursor][cursorrl]
- **Composer 2** (25 Mar 2026, vendor): CursorBench 61.3, Terminal-Bench 61.7, SWE-bench Multilingual 73.7 — [arXiv][composer2]
- **Cursor Tab** online RL (2025, vendor, primary not fetched): 21% fewer suggestions, 28% higher accept rate — via [Cursor][cursorrl]
- **Bugbot learned rules** (8 Apr 2026, vendor): rules mined from downvotes, replies, and missed bugs; tested on new PRs, promoted or disabled by feedback. 110,000+ repos, 44,000+ rules. Resolution 52% (Jul 2025) → 78.13% (50,310 PRs). Others: Greptile 63.49%, CodeRabbit 48.96%, Copilot 46.69%, Codex 45.07%, Gemini 30.93% (public repos, LLM-judged). Text rules, not weights; gain confounded by model upgrades — [Cursor][bugbot]
- **Cognition**: SWE-grep (RL-trained parallel search subagents) and SWE-1.5 (end-to-end RL, up to 950 tok/s on Cerebras) — [Cognition][swe15]. SWE-1.6 (Mar 2026): same base, ~100× compute, Pro 50.4% vs 40.1% (vendor) — [preview][swe16], [Cerebras][cerebras]
- **Codeium/Windsurf** (1 Apr 2024): context awareness +27% accepted code. Per-customer fine-tuning only "sparingly", for DSLs/rare languages; took weeks; goes stale with base changes — [blog][codeium]
- **Poolside**: only vendor selling per-customer fine-tuning, inside the customer's environment; trained with RLCEF (RL from code-execution feedback) — [Poolside][poolside], [Sacra][sacra], [Malibu 2.1, Jun 2026][malibu]. No customer gain published.
- **Augment**: context engine; fine-tunes per *task*, not per customer — [podcast][augpod], [guide][augguide]
- **Tabnine**: RAG over fine-tuning; Enterprise Context Engine — [post][tabnine]
- **Greptile** (vendor): learns standards from PR comments and reactions — [Greptile][greptile]
- **Tessl** (May 2026): the stack around the model (evals, context, skills) is now the main problem — [Tessl][tessl]

Takeaway: weights train globally where signal is huge; customer knowledge lives in context. Even at Cursor's scale online RL gets reward-hacked; a solo dev has far less signal.

## 5. Why continual fine-tuning is hard

- **Staleness**: new code needs re-training; a new base means redoing it. Indexes update fast — [Codeium][codeium]
- **Too little data**: private code is tiny vs pretraining; tens of millions of React lines didn't improve React — [Codeium][codeium]
- **Scaling**: RAG gains keep growing with codebase size — [Tencent][tencent]
- **Forgetting**: SFT hurt out-of-domain; RL didn't — [SWE-RL][swerl]
- **Reward hacking**: Composer examples above — [Cursor][cursorrl]
- **Eval at small scale**: 7B gave no resolve-rate signal — [arXiv][floor]
- **Platform risk**: OpenAI fine-tunes die with their base — [deprecations][oaidep]; "a fine-tune is a fork you must maintain" (Jul 2026) — [Tian Pan][tianpan]
- **Capability gap**: 27B bases 53.5–61.7% Pro vs 66–68% for the largest open/hosted builds — [Morph][morph]
- **Privacy**: Poolside trains in the customer's environment — [Latent Space][latent]
- **Two clocks** (my inference): repos change weekly; open bases were replaced every ~3–4 months in 2026 (Qwen3.5 Feb, 3.6 Apr, 3.8 Aug). Each swap throws the adapter away.

## 6. Non-parametric alternatives

- **AGENTS.md study** (ETH; Feb–Sep 2026; ICLR 2026): context files generally don't raise success and add **20%+ cost**. Agents follow them but don't find files faster. Repo overviews don't help. Human-written files ~+4%; LLM-written ones only help when docs are missing. Use for non-standard practices only — [arXiv][agentsmd], [v1][agentsmdv1]
- **Probe-and-refine** (Jun 2026): Qwen3.5-35B-A3B on Verified: tuned guidance 33.0% vs static 28.3% vs none 25.5% (p < 0.001). Gain from more instances getting a patch (+14.5 pp), not better patches (~59%) — [arXiv][probe]
- **SkillsBench** (Feb 2026): curated skills +16.2 pp avg (+16.4 in NeurIPS version); +4.5 pp software eng to +51.9 pp healthcare; 16 of 84 tasks worse. Self-generated skills −1.3 pp — [arXiv][skillsbench]
- **VibeMemBench** (Sep 2026): 90 repos, 3,634 past runs. *Verified* experience: +1.1–4.5 pp on 4 of 5 solvers, fewer steps on all. Existing memory systems: 11 of 12 pairings no better than none — [arXiv][vibemem]
- **MemCoder** (Mar 2026, author-reported): commit-based memory, DeepSeek-V3.2 68.4% → 77.8% — [arXiv][memcoder]
- **MemGovern** (Jan 2026, author-reported): 135k experience cards from issues/PRs, +4.65% — [arXiv][memgov]
- **SWE-ContextBench** (Feb 2026): 300 + 99 tasks for measuring experience reuse — [arXiv][swectx]

Takeaway: outcome-selected context helps by single to low double digits. It needs no GPU, survives base upgrades, and is readable. Gains shrink as the model gets stronger.

## 7. Harness tuning per repo

- **gskill** (18 Feb 2026, author-reported): SWE-smith makes ~300 tasks per repo (200 train / 50 val / 60 test); GEPA evolves a SKILL.md in <300 rollouts with Mini-SWE-Agent + gpt-5-mini. **Jinja 55% → 82%, Bleve 24% → 93%** — [GEPA blog][gskill], [code][gepacode]
- **Transfer to Claude Code** (same post; a couple of numbers differ between text and charts):

| Repo + model | Before | After |
|---|---|---|
| Bleve + Haiku 4.5 | 79.3% (173 s) | 98.3% (142 s) |
| Bleve + Sonnet 4.5 | 94.8% (285 s) | 100% (169 s) |
| Jinja + Haiku 4.5 | 93.9% (177 s) | 100% (148 s) |
| Jinja + Sonnet 4.5 | 100% (254 s) | 98.5% (225 s) |

- **gskill limits**: simple synthetic bugs; text only, no scripts; two repos; no cost reported.
- **GEPA** (ICLR 2026): beats MIPROv2 by 10+ points — [ICLR][gepa]
- **Arize** (Nov 2025, vendor, secondary): tuning only Claude Code's CLAUDE.md: **+5.19% cross-repo, +10.87% in-repo** — [NHI][arize]
- **Cline**: +15% with ~150 examples — [talk][cline]
- **Probe-and-refine**: tunes with single LLM calls, no agent loop; failed with a weaker model (Nemotron-3-Nano-30B) — [arXiv][probe]
- **ACE** (Oct 2025): evolving playbook (generate → reflect → curate); +10.6% agents, +8.6% finance; not coding-specific — [arXiv][ace]

Takeaways:
- In-repo tuning gave ~2× the cross-repo gain (Arize): best evidence that per-repo specialisation is worth it.
- On a strong model (Sonnet 4.5) accuracy was already saturated; the win was 10–40% faster runs.
- Nobody has tuned on *real past PRs* with a time-based holdout. Open, cheap experiment.
- Overfit risk: skills fit the synthetic task style.

## 8. Recommendation

Fine-tuning only pays off with (no measured crossover exists):
- a **DSL or rare language**, and even then it took weeks — [Codeium][codeium]
- **huge aggregate signal** (Cursor's 5-hour cycles, Cognition's 100× compute)
- **hard on-prem needs** (Poolside)

Ranked options for a solo project (my synthesis):
1. **Per-repo skill/guidance optimisation** (gskill, probe-and-refine). Only approach with per-repo agentic gains; API-only; output is a text file.
2. **Feedback-promoted rules** (Bugbot-style). Grows with use; needs a feedback signal; no clean delta.
3. **Verified memory** from past runs. +1–4.5 pp, but only with an outcome check.
4. **LoRA on 27–35B**. No per-repo agentic evidence, loses frontier capability, dies with each base, needs the same eval set anyway.

Plan:
- **Build the eval set first** (repo tasks with tests). Every option needs it.
- Generate ~300 tasks, hold out ~60, baseline, optimise, re-measure on holdout plus some real past PRs. A null result on a frontier model is plausible and still useful.
- Speculation: per-repo LoRA makes sense for making a **cheap local model** competitive on one repo. Untested.

## Open gaps

- Per-org agentic fine-tune with a held-out delta; per-repo fine-tune vs tuned context head-to-head; adapter + context combined.
- How fast a repo fine-tune decays; minimum trajectories needed; crossover point; end-to-end cost of gskill or LoRA.
- Harness tuning on features/refactors (all results are bug fixes); how often skills need re-tuning; independent gskill replication.
- Unchecked: Devstral 2, DeepSeek R-series successors, QLoRA VRAM for long trajectories, Gemini/Bedrock tuning, managed RL for open models, Sourcegraph, Factory, Refact.ai, CodeRabbit, Tabnine private models, Claude Code memory evals.

[sweg]: https://www.emergentmind.com/topics/swe-gym
[lego]: https://arxiv.org/pdf/2601.01426
[smith]: https://arxiv.org/pdf/2504.21798
[batch]: https://www.deeplearning.ai/the-batch/stanford-and-alibaba-build-bug-fixing-dataset-and-pipeline-to-train-ai
[r2e]: https://arxiv.org/pdf/2504.07164
[swerl]: https://proceedings.neurips.cc/paper_files/paper/2025/hash/7107d4d2e837bde2171c6b71b5bde954-Abstract-Conference.html
[swerlhf]: https://huggingface.co/papers/2502.18449
[kimidev]: https://arxiv.org/pdf/2509.23045
[together]: https://together.ai/blog/coderforge-preview
[nebius]: https://nebius.com/blog/posts/openhands-trajectories-with-qwen3-coder-480b
[next]: https://arxiv.org/pdf/2603.20691
[floor]: https://arxiv.org/abs/2607.17205
[ibm]: https://arxiv.org/abs/2602.05780
[tencent]: https://arxiv.org/abs/2505.15179
[freire]: https://www.alphaxiv.org/abs/2603.16526
[demo]: https://github.com/TopologyApplied/code_repo_finetuning
[morph]: https://www.morphllm.com/best-open-source-llm
[morphcode]: https://www.morphllm.com/best-ai-model-for-coding
[composer2]: https://arxiv.org/abs/2603.24477
[fwlora]: https://pricingsaas.com/news/article/fireworks-launches-serverless-training-api-with-per-token-lora-pricing
[oaidep]: https://developers.openai.com/api/docs/deprecations
[tessl]: https://tessl.io/blog/openai-shutting-fine-tuning-signals-for-enterprise-ai
[rft]: https://help.openai.com/en/articles/11323177-billing-guide-for-the-reinforcement-fine-tuning-api
[vb]: https://venturebeat.com/ai/you-can-now-fine-tune-your-enterprises-own-version-of-openais-o4-mini-reasoning-model-with-reinforcement-learning
[oaiforum]: https://community.openai.com/t/deprecation-of-fine-tuned-models-but-still-cant-access-newer-ones/1379550
[haiku]: https://www.anthropic.com/news/fine-tune-claude-3-haiku-ga
[ertas]: https://www.ertas.ai/blog/can-you-fine-tune-claude
[fwtg]: https://www.morphllm.com/comparisons/fireworks-vs-together
[gmi]: https://www.gmicloud.ai/en/blog/llm-endpoint-provider-compare
[mdt]: https://www.modern-datatools.com/compare/fireworks-ai-vs-together-ai
[tgprice]: https://support.together.ai/articles/7922061943-fine-tuning-pricing
[cursorrl]: https://cursor.com/blog/real-time-rl-for-composer
[bugbot]: https://cursor.com/blog/bugbot-learning
[swe15]: https://cognition.ai/blog/swe-1-5
[swe16]: https://cognition.ai/blog/swe-1-6-preview
[cerebras]: https://www.cerebras.ai/blog/case-study-cognition-x-cerebras
[codeium]: https://devin.ai/blog/personalization-context-awareness-vs-customer-specific-finetuning
[poolside]: https://www.poolside.ai/checkpoint/unveiling-our-partnership-with-aws
[sacra]: https://sacra.com/c/poolside/
[malibu]: https://docs.poolside.ai/release-notes/models
[augpod]: https://tessl.io/podcast/rag-beats-fine-tuning-in-learning-your-code-base---but-it-doesnt-make-ai-a-better-developer
[augguide]: https://www.augmentcode.com/guides/7-ways-context-engineering-supercharges-enterprise-ai-dev
[tabnine]: https://www.plushcap.com/content/tabnine/blog/tabnine-your-ai-doesnt-need-more-trainingit-needs-context
[greptile]: https://greptile.com/greptile-vs-bugbot
[tianpan]: https://tianpan.co/blog/2026-07-02-your-fine-tune-is-a-fork-you-have-to-maintain
[latent]: https://latent.space/wiki/poolside-3cc500e3/
[agentsmd]: https://arxiv.org/abs/2602.11988
[agentsmdv1]: https://arxiv.org/abs/2602.11988v1
[probe]: https://arxiv.org/abs/2606.20512
[skillsbench]: https://arxiv.org/abs/2602.12670
[vibemem]: https://arxiv.org/abs/2609.23570
[memcoder]: https://arxiv.org/pdf/2603.13258
[memgov]: https://arxiv.org/abs/2601.06789?context=cs
[swectx]: https://www.arxiv.org/abs/2602.08316
[gskill]: https://gepa-ai.github.io/gepa/blog/2026/02/18/automatically-learning-skills-for-coding-agents/
[gepacode]: https://github.com/gepa-ai/gepa
[gepa]: https://proceedings.iclr.cc/paper_files/paper/2026/hash/0e9e708b6f48e14fd0ac29e167413f76-Abstract-Conference.html
[arize]: https://nhimg.org/articles/prompt-learning-for-claude-code-shows-prompt-level-gains/
[cline]: https://ai.engineer/talks/the-unreasonable-effectiveness-of-prompt-learning
[ace]: https://arxiv.org/html/2510.04618v1
