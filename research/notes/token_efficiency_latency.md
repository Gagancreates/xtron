# Token efficiency and latency in coding-agent harnesses (as of 2026-11-15)

**Tags:** **[V]** vendor reporting on its own product. **[I]** independent measurement. **[S]** secondary source or snippet; primary not read. "Implications" are my inferences, not the sources'.

## Key takeaways

- **The prefix is the bill.** Each turn re-sends the fixed prefix plus history; in long sessions ~98% of tokens are cache reads. Cost ≈ prefix size × turns × cache hit rate.
- **Never break the cache mid-session.** Changing tools, system prompt, model or effort re-bills the whole prefix. A self-evolving harness should change itself between sessions.
- **Few, stable tools.** Tool schemas are the biggest fixed cost. Bash-only and 4-tool agents keep up with heavy harnesses. Load the rest lazily.
- **Trim old tool output cheaply.** Observation masking matches LLM summaries at about half the cost of no management. Accuracy falls as context grows on every model tested.
- **Latency is mostly turn count.** Parallel tool calls, fast small models for search, and edits that don't need retries beat raw model speed.
- **Harness choice matters.** Same model, different harness: up to 40x difference in tokens per solved task, only 0–8 points in pass rate.

---

## 1. Where the tokens go

**Fixed overhead**
- **Claude Code cold start ~33,000 tokens** (clean config, no MCP, no instruction files): tool schemas ~24,000 (27 tools), system prompt ~6,500, reminders ~2,000. Logging proxy, 2026-07-13, credited to systima.ai, version not stated. [I] [bestagent.dev][bestagent]
- **OpenCode cold start ~7,000** (prompt ~2,000, 10 tools ~4,800): 4.7x less. [I] [bestagent.dev][bestagent]
- **Real-world Claude Code 75,000–85,000** with MCP servers and CLAUDE.md: over 40% of a 200k window. [I] [bestagent.dev][bestagent]
- **Conflict on system-prompt size:** ~6,500 (proxy, prompt only) vs ~14,328 (post-compaction floor, likely includes tools/CLAUDE.md). [bestagent.dev][bestagent]; [dev.to/slima4][slima]
- **MCP servers are costly** (MCP = Model Context Protocol, a standard for plugging external tools into agents):
  - 5 servers / 58 tools ≈ 55K tokens; Jira alone ≈ 17K; Anthropic has seen 134K of tool definitions (2025-11-24). [V] [Anthropic advanced tool use][adv-tools]
  - Playwright 21 tools ≈ 13.7k; Chrome DevTools 26 tools ≈ 18k; 7–9% of the window each (2025-11-30). [I, author's count] [Pi][pi]

**History re-sends**
- **Cache reads = 98% of tokens** in a 157-turn Claude Code session (transcript analysis; posted Mar 14, year/version not shown). Cache reads grew ~14k → ~167k within one segment. [I] [dev.to/slima4][slima]
- **Unstable prefix:** Claude Code used several request shapes per session and up to 54x more cache-write tokens than OpenCode (53,839 vs 1,003 on one task). [I] [bestagent.dev][bestagent]
- **Input:output ≈ 100:1** at Manus; ~50 tool calls per task (2025-07-18). [V] [Manus][manus]
- **Sub-agents multiply baseline:** a 121,000-token task became 513,000 across two sub-agents (~4x). [I] [bestagent.dev][bestagent]

**Harness comparisons**
- **Up to 40x tokens per solved task, 0–8 points pass rate** (Goose, OpenCode, OpenHands-SDK; Qwen 3.6 Plus, MiniMax M2.5; 50-task Terminal-Bench Pro subset; ICML 2026). Idle turns are a wait cost too. [I] [Scaffold Effect][icml]
- **Same model (DeepSeek V4 Flash), 30 workflows, Aug 2026, Composio.** One run per task. [S, source 403] [The New Stack][tns]

  | Harness | Pass | Median time | Tokens/task |
  |---|---|---|---|
  | Pi | 66.7% | 132.2s | ~559k |
  | Claude Code | 53.3% | 122.7s | ~742k |
  | Codex | 53.3% | 245.0s | ~678k |
  | OpenCode | 46.7% | 129.7s | ~692k |

  Cost per successful task: $0.028 (Pi) to $0.195 (Claude Code).
- **Raw tokens ≠ cost:** in another benchmark Codex was cheaper per solved task than Claude Code despite more raw tokens (cache mix). [S] [The New Stack][tns]

**Implications**
- Tool schemas are ~73% of Claude Code's cold start. A 4–10 tool harness starts 5–30x lighter than a 27-tool one.
- The levers are **fewer turns** and **a stable prefix**. Not invalidating the prompt beats shrinking it.
- Opus 5.5: a 33k prefix ≈ $0.13/request uncached vs ≈ $0.007 cached (my arithmetic).

---

## 2. Prompt caching

**What it is:** the provider stores the processed start of a prompt (the prefix). A later request starting with the same bytes is billed at a discount and runs faster. Any change invalidates everything after it.

**By provider** (docs read 2026-11-15)

| Provider | Write | Read | Min prefix | Lifetime |
|---|---|---|---|---|
| **Anthropic** | 1.25x (5 min) / 2x (1 h) | 0.1x; 0.05x Opus/Sonnet 5.5; 0.025x Fable/Mythos 5.1–5.2 | 512 (current); 1,024–4,096 older | 5 min, refreshed on hit |
| **OpenAI GPT-5.6+** | 1.25x (30 min) / 2.5x (12 h) | 0.1x; 0.05x GPT-6.1 Sol/Terra | 1,024 | 30 min |
| **OpenAI ≤5.5** | free, automatic | model-dependent | — | ~5–10 min idle (max 1 h) or 24 h |
| **Gemini 2.5+** | free, implicit | 90% off (75% on 2.0) [S] | 4,096 (Gemini 4, 3.8/3.6 Flash, 3.1 Pro Preview); 2,048 (2.5) | — |
| **DeepSeek** | free, disk cache | not on page | — | hours to days |

Sources: [Anthropic][anth-cache], [OpenAI][oai-cache], [Gemini][gem-cache], [DeepSeek][ds-cache], Gemini discount via [developersdigest][dd] [S].

- **Anthropic $/MTok** (input / 5-min write / read / output): Fable 5.2 $8/$10/$0.20/$40; Opus 5.5 $4/$5/$0.20/$20; Sonnet 5.5 $2/$2.50/$0.10/$10; Haiku 5.5 (≤100K) $0.10/$0.125/$0.01/$0.50. [Anthropic][anth-cache]
- **Cross-provider** (Oct 2026): "pay to write" = OpenAI 5.6+, Anthropic, Qwen explicit (1.25x); "free write, best effort" = DeepSeek, Mistral, xAI, Gemini implicit, older OpenAI. A reused 100K prefix costs 71–93% less. [S] [developersdigest][dd]

**Anthropic rules** [Anthropic][anth-cache]
- Up to 4 explicit breakpoints, or one top-level `cache_control` that advances automatically. Each looks back 20 blocks.
- Order `tools → system → messages`; a change invalidates its level and all later ones.
  - Tools change → all three invalid.
  - `tool_choice`, images added/removed, web-search/citations/speed toggles → system and/or messages.
  - Thinking/effort changes: model-specific.
- Pre-warm with `max_tokens: 0`.
- Fast and standard speed have separate caches. [fast mode][anth-fast]
- No numeric latency saving given.

**OpenAI rules** [OpenAI][oai-cache]
- GPT-5.6+ has explicit breakpoints and `prewarm`.
- Caches are per machine; >~15 req/min per prefix overflows. `prompt_cache_key` helps routing before 5.6.
- **Breakers:** model change; tool names, descriptions, schemas or **order**; `parallel_tool_calls`; `text.format`, `reasoning.effort`, `text.verbosity`; compaction/truncation; edits before a breakpoint; extending a message instead of appending.
- Advice: stable first, dynamic last; append only; keep tools fixed, restrict with `tool_choice: "none"` / `allowed_tools`.
- Cached tokens still count toward rate limits.

**Gemini and DeepSeek**
- **Gemini 4 quirk:** the previous request is fully cached only if the new one adds ≥2,050 tokens; otherwise the last 2,050 are re-billed at full rate. Explicit cache objects exist on Gemini 3/2.5 only. [Gemini][gem-cache]
- **DeepSeek:** prefix match, best effort; usage reports `prompt_cache_hit_tokens` / `prompt_cache_miss_tokens`. [DeepSeek][ds-cache]

**How makers design for it**
- **Claude Code** (Thariq Shihipar; page dated 2026-04-30, a summary says 2026-02-19) [V] [caching post][cc-cache]
  - Alerts on hit rate; declares SEVs when it drops. "A few percentage points" of misses matter.
  - Order by stability: static prompt + tools → CLAUDE.md → session context → messages.
  - Own bugs: timestamp in the static prompt; random tool order; changing tool parameters.
  - Updates go in messages (`<system-reminder>`), never in the system prompt.
  - No mid-session model switch: 100k into an Opus session, staying on Opus is cheaper than moving to Haiku, which rebuilds the cache. Use a sub-agent with a hand-off.
  - No tool add/remove mid-session. Plan mode = `EnterPlanMode`/`ExitPlanMode` tools + a message. MCP tools are fixed-order `defer_loading: true` stubs.
  - **Cache-safe forking:** run compaction with the identical prefix plus a new user message. ~1/10 the uncached cost; ~20k summary; reserve a buffer.
- **Manus** (2025-07-18) [V] [Manus][manus]
  - KV-cache hit rate is "the single most important metric"; cached Sonnet input was $0.30 vs $3/MTok.
  - Append-only, deterministic JSON key order, no second-level timestamps.
  - Hide tools with logit masking and name prefixes (`browser_`, `shell_`) instead of removing them.
- Tool search preserves the cache: deferred tools aren't in the initial prompt. [V] [adv. tool use][adv-tools]

**Implications**
- Editing tools mid-session invalidates everything, so a self-evolving harness must change only at session start (see last section).
- Break-even is one cache hit. Idle gaps beyond the TTL re-bill the prefix; long-TTL writes pay only across long pauses.
- Compaction, context editing and clearing each force one full re-write. Do them rarely, in big steps.
- Gemini 4 penalises tiny turns; batch tool calls.

---

## 3. Keeping the tool set small

**Few tools**
- **Pi:** 4 tools (read, write, edit, bash); prompt + tools "below 1000 tokens"; no MCP, sub-agents, plan mode or to-dos. Ran Terminal-Bench 2.0 with Opus 4.5 (rank only in images). Notes tmux-only Terminus 2 holds its own (2025-11-30). [V/author] [Pi][pi]
- **mini-swe-agent:** ~100 lines, bash only, no tool-calling API, append-only history, stateless `subprocess.run`. Claims >74% SWE-bench Verified (model/date not stated). [V] [mini-swe-agent][mini]
  - A Vals.ai page (2026-09-01) reportedly shows 97.0% (Opus 5) and 96.4% (DeepSeek V4 Pro). [S, unverified] [Vals.ai][vals]
- **Vercel d0:** 17 tools → bash in a sandbox (+ ExecuteSQL). Success 80% → 100%; time 274.8s → 77.4s (3.5x); tokens ~102k → ~61k (−37%); steps ~12 → ~7. Opus 4.5, only 5 queries, needs good docs (2025-12-22). [V] [Vercel][vercel]
- **Anthropic:** minimal, non-overlapping tools; "if a human can't say which tool to use, the agent can't either" (2025-09-29). [V] [context eng.][ctx-eng]
- **Tool design** (2025-09-11) [V] [writing tools][tools]: concise `response_format` 72 vs 206 tokens; Claude Code caps responses at 25,000 tokens; merge multi-step ops; namespace by prefix.

**Lazy loading** (send names or stubs; fetch full schemas on demand)
- **Anthropic Tool Search:** ~77K → ~8.7K tokens for 50+ MCP tools (stated 85%, figures give ~89%). Accuracy Opus 4 49% → 74%, Opus 4.5 79.5% → 88.1%. Use above ~10K tokens or 10+ tools (2025-11-24). [V] [adv. tool use][adv-tools]
- **Cursor:** MCP descriptions looked up on demand → **46.9% fewer tokens** in an A/B test on runs that used MCP (significant, high variance; 2026-01-06). [V] [Cursor][cursor-dyn]
- **Tool-use examples** (1–5 per tool): complex-parameter accuracy 72% → 90%. Adding tokens can pay. [V] [adv. tool use][adv-tools]
- **Skills:** only name + description static; body and scripts loaded on demand. [V] [Cursor][cursor-dyn]
- **Tools as files:** MCP tools as a browsable directory, or `search_tools` with name/description/schema detail levels (2025-11-04). [V] [code exec MCP][code-mcp]

**Code mode** (the model writes code that calls many tools, instead of one model turn per call)
- **Anthropic code execution with MCP** (2025-11-04) [V] [code exec MCP][code-mcp]: one Drive → Salesforce flow ~150,000 → ~2,000 tokens (98.7%); a 2-hour transcript passed twice adds ~50,000; filtering a 10,000-row sheet shows 5 rows. Needs sandboxing, limits, monitoring.
- **Programmatic tool calling** (2025-11-24) [V] [adv. tool use][adv-tools]: 43,588 → 27,297 tokens (−37%); 20+ calls in one block removes 19+ model passes; accuracy 25.6% → 28.5% (retrieval), 46.5% → 51.2% (GIA).
- **Cloudflare Code Mode** (2026-02-20) [V] [Cloudflare][cf]: 2,500+ endpoints via `search()` + `execute()` in ~1,000 tokens vs 1.17M (99.9%); page metadata says "over 2 million". V8 isolate, no filesystem.
- **Independent checks are smaller:** WorkOS 32% (simple) / 81% (complex batch); AIMultiple 78.5% (165K vs 771K). [S] [WorkOS][workos]; [AIMultiple][aim]

**Implications**
- Bash already is code mode for a coding harness.
- Priority: ≤~5 core tools in ~1–5k tokens → defer the rest → capabilities as on-disk skills/CLIs → code execution only for data-heavy work.
- Plan for 30–80% savings, not 98–99.9%.

---

## 4. Context management

**Terms:** *observation masking* replaces old tool outputs with a placeholder (no model call). *Compaction* has an LLM summarise the session so far. *Context editing* auto-drops stale tool calls/results near the limit.

**Masking vs summaries** ("The Complexity Trap", JetBrains/TUM; arXiv 2025-08-29, v3 2025-10-27) [I] [arXiv][complexity]
- Masking **halves cost** vs no management on SWE-bench Verified (SWE-agent, five model setups), matching or slightly beating LLM summaries.
- Hybrid (masking + occasional summary): a further −7% vs masking, −11% vs summaries.
- Qwen3-Coder 480B: 53.8% → 54.8% with masking. Early evidence it holds on OpenHands. [via snippet] [arXiv v2][complexity-v2]
- "Summaries make runs ~15% longer" — secondary, unverified. [S] [Substack][substack]

**Context editing**
- Anthropic: **84% fewer tokens** in a 100-turn web-search eval; "performance" +29% alone, +39% with memory tool (undefined metric; 2025-09-29). [V] [context management][ctx-mgmt]
- Tool-result clearing is the "lightest touch" compaction. [V] [context eng.][ctx-eng]

**Compaction**
- Claude Code keeps decisions, open bugs, implementation details and the 5 most recent files. Tune for recall, then precision. [V] [context eng.][ctx-eng]
- Observed: fires at ~83% of the window (~167k); summaries 10.6k–18.8k; ~7% of session tokens; ~17% of window unused; ~$0.25 per compaction on Opus. Tables don't fully reconcile. [I] [dev.to/slima4][slima]
- Must reuse the parent prefix or everything is re-billed uncached (section 2).
- Cursor saves pre-summary history as a searchable file. [V] [Cursor][cursor-dyn]

**Sub-agents**
- Burn tens of thousands of tokens, return 1,000–2,000. [V] [context eng.][ctx-eng] But total rises ~4x (section 1).
- Pi rejects them: gather context in a separate session, hand over an artifact. [author opinion] [Pi][pi]
- Amp: "the more context, the worse the results"; keep threads short; **handoff** to a new thread via a second model (Nov 2025, archived; newer models more forgiving). [V] [Amp][amp]

**Files as memory**
- Persist NOTES.md / to-dos; Claude tracked state over 1,200+ steps (Pokémon). [V] [context eng.][ctx-eng]
- Manus [V] [Manus][manus]: filesystem as unlimited memory; **restorable** compression (drop content, keep URL/path); rewrite `todo.md` to restate the plan at the end; keep failures and stack traces.

**Large outputs**
- Cursor spills long shell/MCP output to files; the agent `tail`s them. [V] [Cursor][cursor-dyn]
- Claude Code caps at 25,000 tokens; use pagination/filters. [V] [writing tools][tools]
- Amp truncates @-mentioned files at 500 lines, 2KB/line. [V] [Amp][amp]

**Context rot** (longer input → worse answers)
- Chroma, 18 models: accuracy fell with length in every test, even word copying (25–10,000 words) (2025-07-14). [I] [Chroma][chroma]
  - LongMemEval: ~300-token focused prompts beat ~113k full ones on all families. One distractor hurts. Shuffled haystacks beat coherent ones.
  - Claude abstains when unsure (fewest hallucinations); GPT answers wrongly with confidence more often.
- Cognition: polluting context is "more detrimental than leaving some context out" (2025-10-16). [V] [SWE-grep][cog]

**Implications**
- Default stack: cap/spill output → mask in big infrequent steps → compaction last, forked from the prefix → notes file.
- Sub-agents: ~4x tokens for a clean main context and parallelism. Use for exploration only.
- Masking breaks the cache from the edit point; clear at thresholds, not every turn.

---

## 5. Code retrieval

- **Cursor semantic search** (2025-11-06) [V] [Cursor][cursor-sem]: +12.5% average accuracy (6.5–23.5% by model); code retention +0.3%, +2.6% on 1,000+ file repos; 2.2% more dissatisfied follow-ups without it; grep + semantic best; embeddings trained on agent traces.
- **Claude Code:** no index; CLAUDE.md upfront, glob/grep at runtime. [V] [context eng.][ctx-eng]
- **Cognition SWE-grep** (2025-10-16) [V, a demo, not rigorous] [SWE-grep][cog]
  - >60% of the first turn goes to retrieval; agentic search takes 10–20 serial turns.
  - Up to 8 parallel calls per turn, max 4 turns; 4 → 8 parallel cut turns 6 → 4 at equal quality. grep/read/glob only.
  - SWE-grep-mini >2,800 tok/s, SWE-grep >650 vs Haiku 4.5 140 (20x, 4.5x). Quality "matches frontier models"; exact numbers chart-only.
  - Embeddings: fast but weak on multi-hop. Agentic search: flexible but slow and floods context.
- **Windsurf Fast Context:** SWE-grep sub-agent, "up to 20x faster". [V] [Windsurf][windsurf]
- **Aider repo map:** symbols and signatures per file, ranked by dependency graph, sent every request; default 1k tokens (`--map-tokens`), grows when no files in chat. [V] [Aider][aider-map]
- **Pi:** grep/find/ls off by default; bash covers it. [author] [Pi][pi]

**Implications**
- Start with grep via bash. Add a ~1k repo map rebuilt only at session start (per-turn rebuilds break the cache). Semantic index only above ~1,000 files.
- A fast-model search sub-agent fixes pollution and latency and leaves the main cache alone.

---

## 6. Edit formats

**Formats:** *str_replace* (quote old text, give new); *patch/udiff* (e.g. `apply_patch`); *hashline* (each line read gets a 2–3 char content hash; edits cite hashes; a stale hash rejects the edit); *whole-file*; *fast-apply* (a small model merges a rough edit).

**"The Harness Problem"** (Can Boluk, 2026-02-12; 16 models × 3 formats, 3 runs × 180 React tasks) [I] [link][harness]
- Hashline beat patch on 14/16 models, +15 points average. Grok Code Fast 1 6.7% → 68.3%; GPT-5.1 Codex Mini 60.0% → 77.5%; Gemini 3 Flash +8 to 78.3%.
- Patch failure: Grok 4 50.7%, GLM-4.7 46.2%.
- Hashline vs str_replace: Sonnet 4.5 +3.3; Haiku 4.5 +11.3; Gemini 3 Flash +11.3; MiniMax M2.1 +10; Grok 4 Fast −0.4; GPT-5.2 Codex −0.4; DeepSeek V3.2 −8.3.
- Output tokens with hashline: Grok 4 Fast −61%, Grok Code Fast 1 −49%, MiniMax M2.1 −42%, Sonnet 4.5 −24%, Haiku 4.5 −22%, Gemini 3 Flash −21%; GPT-5.2 Codex +26%, DeepSeek V3.2 +20%.
- Cited history: format alone moved GPT-4 Turbo 26% → 59% (Aider); Cursor found full-file beats diffs under 400 lines and trained a 70B apply model.

**Other evidence** (mostly small samples)
- Hashline hurt Python, neutral on TS/Rust (20 tasks/language). [S] [dev.to/nwyin][nwyin]
- Failure counts: udiff 40, hashline 23, search/replace 19, whole-file 7, AST edits 4 (2026-04-02). [S] [geometricagi][ast]
- Search-replace best for strong models; udiff slightly weaker; hard to isolate. [S] [arXiv 2510.12487][arxiv-edit]
- Large-file refactors: line-range edits 99% first-try vs 58% search/replace, same final solve rate (Oct 2026 preprint). [S] [preprints.org][preprint]
- **Aider polyglot** (2025-11-20), correct / well-formed: gpt-5 high 88.0/91.6 (diff); gpt-5 low 81.3/86.7; Gemini 2.5 Pro 83.1/99.6 (diff-fenced); Claude Opus 4 72.0/97.3 (diff); o3 + gpt-4.1 architect 78.2/100. Weak models use `whole`. [I] [Aider][aider-lb]

**Fast-apply** (vendor-only accuracy)
- **Morph** vs search-and-replace (LLM-judged, undated; "10,500+ tok/s"; apply adds 1.4–3.4s): Sonnet 4 100% vs 95%, 18.9s vs 32.7s, 2.12 vs 5.78 calls; Sonnet 4.5 100/96%, 19.3s vs 38.1s; deepseek-chat 100/88.5%, 44.8s vs 167.1s; grok-code-fast-1 100/84.6%; GPT-5 100/100%, 95.2s vs 124.7s. Overall 2.1–2.3 vs 3.7–7.4 calls per edit. [V] [Morph][morph]
- **Relace apply-3:** ~10k tok/s claimed; OpenRouter 3,195–6,776 tok/s; $0.85/M in, $1.25/M out. [S] [Relace][relace]; [OpenRouter][openrouter]

**Implications**
- Choose format **per model family**: str_replace for Claude/Gemini, apply_patch for GPT/Codex, hashline or whole-file for weaker models.
- Hashline adds read-side tokens not counted in the benchmark.
- A failed edit costs a whole retry turn: reliability is a latency lever.
- Whole-file only for small files; output tokens are slowest and priciest.

---

## 7. Latency

**Fewer turns** (biggest lever)
- Cognition: 10–20 serial turns → 4 turns × 8 parallel calls; 5-second "flow window" target. [V] [SWE-grep][cog]
- Programmatic tool calling removes 19+ model passes; each round-trip costs "hundreds of milliseconds to seconds". [V] [adv. tool use][adv-tools]
- Simpler tools (Vercel 274.8s → 77.4s) and reliable edits (Morph) cut turns too (sections 3, 6).
- Idle turns are harness-specific failure patterns (OpenCode idle loops/timeouts; OpenHands-SDK verify/max-turns; Goose reasoning-heavy). [I] [Scaffold Effect][icml]

**Faster tokens**
- SWE-grep-mini >2,800 tok/s vs Haiku 4.5 140. [V] [SWE-grep][cog]
- **GPT-5.3-Codex-Spark on Cerebras** (preview 2026-02-12): >1,000 tok/s vs ~65–70 for GPT-5.3-Codex (third-party); 128k, text only; minimal edits, no auto-tests. OpenAI also cut round-trip overhead −80%, per-token −30%, time-to-first-token (TTFT) −50% via persistent WebSocket. SWE-Bench Pro ~56% vs ~72% unconfirmed. [S] [OpenAI][spark]; [VentureBeat][vb]
- **Claude fast mode** (docs 2026-11-15): up to 2.5x output speed on Fable 5.2, Mythos 5.2, Opus 5.5; **no TTFT gain**; 2x price (Fable 5.2 $16/$80, Opus 5.5 $8/$40 per MTok); own rate limit and cache; not with Batch/Priority. [fast mode][anth-fast]
- **GPT-5.4 `/fast`:** 1.5x speed, 2x credits. [S] [blog][dv]

**Warm cache:** model, effort or verbosity changes mean a cold prefix (section 2); route to small models via sub-agents; pre-warm before the first request. [caching post][cc-cache]; [OpenAI][oai-cache]

**Wall-clock:** same model, Aug 2026: Claude Code 122.7s, OpenCode 129.7s, Pi 132.2s, Codex 245.0s (median). [S] [The New Stack][tns]. mini-swe-agent claims faster startup, no number. [V] [mini-swe-agent][mini]

**Implications (ranked):** (1) parallel calls/batching; (2) never switch model, effort, speed or tools mid-session; (3) fast search sub-agent; (4) reliable edits; (5) short outputs; (6) paid fast tier only when interactive.

---

## 8. What makers agree on

**Consensus:** protect the cache prefix; few stable tools; load the rest just-in-time from files; keep bulky output out of main context; do the simplest thing that works. **Split:** sub-agents (Anthropic, Cognition, Amp yes; Pi no) and semantic indexes (Cursor yes; Claude Code no).

Extra points: Anthropic says evaluate tools on real multi-call tasks (track runtime, calls, tokens, errors) and write actionable errors ([writing tools][tools]). Manus adds controlled variation to avoid few-shot ruts and rebuilt its framework four times ([Manus][manus]). Pi has no background bash and uses CLIs with on-demand READMEs instead of MCP ([Pi][pi]). Cursor treats files as the universal interface ([Cursor][cursor-dyn]). Boluk: the harness, not the model, is often the bottleneck ([link][harness]).

---

## For the self-evolving harness

- **Priority:** (1) byte-stable, append-only prefix; (2) 4–6 tools under ~2k tokens, rest deferred or as skills; (3) output cap + spill to files; (4) coarse masking, forked compaction; (5) parallel calls + fast search sub-agent; (6) per-model edit format.
- **Evolve between sessions.** Version the prompt and tool list. Ship changes as new skills/files where possible (no prefix cost); otherwise change the prefix at session start and pre-warm.
- **Fitness signals:** cache hit rate, tokens per solved task, turns per task. Pass rate alone barely separates harnesses.
- **Caveat:** most numbers are vendor-run; independent work (JetBrains, Chroma, ICML, Boluk, proxy traces) agrees in direction but with smaller effects.

---

## Open gaps

- **Tokens:** no primary cold-start counts for Codex CLI or Cursor; no split of file reads vs tool output vs history. [Artificial Analysis][aa] index v2.1 is chart-only; same-model comparison "Coming soon".
- **Caching:** no numeric latency saving in docs (OpenAI's old "up to 80%" gone); DeepSeek prices and Gemini discount not on pages read; no primary per-harness hit rates; OpenAI Codex posts returned 403.
- **Tools:** no controlled tool-count study; Pi's rank and mini-swe-agent's official score unreadable (swebench.com 404); no replication of Cursor's 46.9% or Anthropic's 85%.
- **Context:** no validated token-length target (Amp's "200k Tokens Is Plenty" unread); JetBrains blog 403; no replication of Anthropic's 84/29/39%.
- **Retrieval:** no independent grep vs embeddings vs repo map vs LSP test; no LSP data; Morph WarpGrep and Aider repo-map ablation missing.
- **Edits:** no hashline results on Fable 5.x, GPT-5.6/6.1, Gemini 4; no total cost per format; Diff-XYZ and EDIT-Bench only referenced.
- **Latency:** no 2026 Groq/SambaNova coding data; no Cerebras TTFT; nothing on speculative tool execution or streaming; no primary cross-harness latency table.
- **Makers:** no OpenAI harness lessons beyond caching; no post-2025 Amp sub-agent material; no per-technique ablation in one harness.

[bestagent]: https://bestagent.dev/claude-code-token-overhead-2026/
[slima]: https://dev.to/slima4/where-do-your-claude-code-tokens-actually-go-we-traced-every-single-one-423e
[adv-tools]: https://www.anthropic.com/engineering/advanced-tool-use
[pi]: https://mariozechner.at/posts/2025-11-30-pi-coding-agent/
[manus]: https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus
[icml]: https://icml.cc/virtual/2026/82739
[tns]: https://thenewstack.io/agent-harness-token-costs/
[aa]: https://artificialanalysis.ai/agents/coding-agents
[anth-cache]: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
[anth-fast]: https://platform.claude.com/docs/en/build-with-claude/fast-mode
[oai-cache]: https://developers.openai.com/api/docs/guides/prompt-caching
[gem-cache]: https://aistudio.google.com/docs/caching
[ds-cache]: https://api-docs.deepseek.com/guides/kv_cache
[dd]: https://www.developersdigest.tech/blog/prompt-caching-across-ai-providers-2026
[cc-cache]: https://claude.dev/blog/lessons-from-building-claude-code-prompt-caching-is-everything/
[mini]: https://github.com/SWE-agent/mini-swe-agent
[vals]: https://www.vals.ai/benchmarks/swebench
[vercel]: https://vercel.com/blog/we-removed-80-percent-of-our-agents-tools
[ctx-eng]: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
[tools]: https://www.anthropic.com/engineering/writing-tools-for-agents
[cursor-dyn]: https://cursor.com/blog/dynamic-context-discovery
[code-mcp]: https://www.anthropic.com/engineering/code-execution-with-mcp
[cf]: https://blog.cloudflare.com/code-mode-mcp/
[workos]: https://workos.com/blog/cloudflare-code-mode-cuts-token-usage-by-81
[aim]: https://research.aimultiple.com/code-execution-with-mcp
[complexity]: https://arxiv.org/abs/2508.21433
[complexity-v2]: https://arxiv.org/html/2508.21433v2
[substack]: https://practiceoverflow.substack.com/p/compaction-the-hidden-trick-that
[ctx-mgmt]: https://claude.com/blog/context-management
[amp]: https://ampcode.com/guides/context-management
[chroma]: https://www.trychroma.com/research/context-rot
[cog]: https://cognition.com/blog/swe-grep
[cursor-sem]: https://cursor.com/blog/semsearch
[windsurf]: https://docs.windsurf.com/context-awareness/fast-context
[aider-map]: https://aider.chat/docs/repomap.html
[harness]: https://stencil.so/blog/the-harness-problem
[nwyin]: https://dev.to/nwyin/hashline-vs-replace-does-the-edit-format-matter-15n2
[ast]: https://hn.jakechampion.name/reader/https://geometricagi.github.io/2026/04/02/ast-edits.html
[arxiv-edit]: https://arxiv.org/html/2510.12487v2
[preprint]: https://www.preprints.org/manuscript/202610.1889
[aider-lb]: https://aider.chat/docs/leaderboards/
[morph]: https://www.morphllm.com/benchmarks/fast-apply
[relace]: https://docs.relace.ai/api-reference/instant-apply/apply.md
[openrouter]: https://openrouter.ai/relace/relace-apply-3
[spark]: https://openai.com/index/introducing-gpt-5-3-codex-spark/
[vb]: https://venturebeat.com/technology/openai-deploys-cerebras-chips-for-15x-faster-code-generation-in-first-major
[dv]: https://codex.danielvaughan.com/2026/03/31/codex-spark-cerebras-real-time-coding/
