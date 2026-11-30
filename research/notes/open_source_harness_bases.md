# Open-source coding agent harnesses as fork/build bases (as of 2026-11-15)

> Source-level explainer of how Pi works: [../../docs/01-how-pi-works.md](../../docs/01-how-pi-works.md).

**Reading notes**
- Repo facts (stars, license, language, pushes, releases) are from the GitHub API on 2026-11-15, cited to the repo.
- "Repo size" = GitHub's byte count for all code (tests, UI included). A bloat signal, not loop size.
- "Measured" line counts = `wc -l` on the default branch, same date.
- tbench.ai could not be read, so all Terminal-Bench numbers are second-hand.
- Links are reference-style; full URLs are in **Sources** at the bottom.

## Key takeaways
- **Pi is the best fit.** Lowest measured overhead (~1.9k tokens), MIT, and its extension API already lets an agent add tools and edit its prompt at runtime. Build an extension, not a fork.
- **Only three bases are permissive, huge and shipping weekly:** Pi (MIT, TypeScript), OpenCode (MIT, TypeScript), Codex CLI (Apache-2.0, Rust).
- **Tool schemas drive token cost.** Baselines span ~17x: Pi ~1.9k to Claude Code ~31-33k.
- **Harness beats model on Terminal-Bench:** 15-25 points on the same model, vs 2-3 per model generation.
- **The loop is easy; the edges are hard.** A good loop is a few hundred lines. Edit format, provider quirks, caching, compaction, sandboxing and TUI are the real work.
- **Missing piece:** a loop that tests and keeps or drops self-made tools and prompt edits. Hermes and Meta-Harness are the references.

## 1. Candidates

| Candidate | Repo | License | Lang | Stars | Latest release | Last push | Status |
|---|---|---|---|---|---|---|---|
| Codex CLI | [openai/codex][codex] | Apache-2.0 | Rust | 135,337 | rust-v0.169.0 (2026-11-13) | 2026-11-15 | Active |
| OpenCode | [anomalyco/opencode][opencode] (was sst/) | MIT | TS | 226,931 | v1.19.5 (2026-10-28) | 2026-11-15 | Active |
| Pi | [earendil-works/pi][pi] (was badlogic/pi-mono) | MIT | TS | 122,074 | v1.5.2 (2026-11-10) | 2026-11-15 | Active |
| Aider | [Aider-AI/aider][aider] | Apache-2.0 | Python | 50,120 | v0.86.0 (2025-08-09) | 2026-05-22 | Stalled |
| Goose | [aaif-goose/goose][goose] (was block/) | Apache-2.0 | Rust | 56,630 | v1.59.1 (2026-11-14) | 2026-11-14 | Active |
| mini-swe-agent | [SWE-agent/mini-swe-agent][mini] | MIT | Python | 9,621 | v2.4.6 (2026-07-23) | 2026-11-09 | Active, slow releases |
| SWE-agent | [SWE-agent/SWE-agent][sweagent] | MIT | Python | 20,806 | n/a | 2026-11-09 | Superseded by mini |
| Crush | [charmbracelet/crush][crush] | FSL-1.1-MIT | Go | 29,094 | v0.101.0 (2026-11-12) | 2026-11-15 | Active |
| Cline | [cline/cline][cline] | Apache-2.0 | TS | 71,644 | v4.1.26 (2026-10-26) | 2026-11-13 | Active |
| Roo Code | [RooCodeInc/Roo-Code][roo] | Apache-2.0 | TS | 24,237 | n/a | 2026-05-15 | Archived |
| Kilo Code | [Kilo-Org/kilocode][kilo] | MIT | TS | 27,991 | v7.8.27 (2026-11-05) | 2026-11-15 | Active |
| Gemini CLI | [google-gemini/gemini-cli][gemini] | Apache-2.0 | TS | 108,838 | v0.68.0 (2026-11-10) | 2026-11-15 | Active |
| Qwen Code | [QwenLM/qwen-code][qwen] | Apache-2.0 | TS | 30,441 | v0.27.4 (2026-11-15) | 2026-11-15 | Active |
| Kimi CLI (Python) | [MoonshotAI/kimi-cli][kimicli] | Apache-2.0 | Python | 11,406 | 1.52.0 (2026-09-22) | 2026-09-22 | Archived |
| Kimi Code CLI | [MoonshotAI/kimi-code][kimicode] | MIT | TS | 8,228 | n/a | 2026-11-15 | Active (created 2026-05-22) |
| OpenHands | [OpenHands/OpenHands][openhands] (was All-Hands-AI) | MIT | TS | 93,493 | v1.40.0 (2026-11-12) | 2026-11-15 | Active |
| OpenHands SDK | [OpenHands/software-agent-sdk][ohsdk] | MIT | Python | 1,399 | v1.62.0 (2026-11-11) | 2026-11-15 | Active |
| Claude Agent SDK (TS) | [claude-agent-sdk-typescript][casdkts] | Proprietary | n/a | 1,882 | n/a | 2026-11-13 | Active |
| Claude Agent SDK (Py) | [claude-agent-sdk-python][casdkpy] | MIT wrapper | Python | 8,549 | n/a | 2026-11-14 | Active |
| Letta Code | [letta-ai/letta-code][letta] | Apache-2.0 | TS | 3,841 | v0.34.62 (2026-11-15) | 2026-11-15 | Active |
| Hermes Agent | [NousResearch/hermes-agent][hermes] | MIT | Python | 263,479 | v0.23.1 (2026-11-10) | 2026-11-15 | Active |
| Trae Agent | [bytedance/trae-agent][trae] | MIT | Python | 12,202 | none | 2026-02-05 | Stalled |
| Amp | no public repo | Closed | n/a | n/a | n/a | n/a | Closed |

Also found:

| Candidate | Repo | License | Lang | Stars | Note |
|---|---|---|---|---|---|
| oh-my-pi | [can1357/oh-my-pi][omp] | MIT | TS | 39,058 | Pi fork; last push 2026-11-14 |
| OpenClaw | [openclaw/openclaw][openclaw] | MIT | TS | 394,485 | Personal agent built on Pi |
| ForgeCode | [tailcallhq/forgecode][forge] (was antinomyhq/forge) | Apache-2.0 | Rust | 7,633 | v2.14.0 (2026-10-01); high Terminal-Bench claims |
| DeepSeek Harness (`dsh`) | [deepseek-ai/deepseek-harness][dsh] | MIT | TS | 281,273 | Prerelease only; created 2026-08-13 |

**Pi's history** ([eesel], [wal.sh])
- Created by Mario Zechner as badlogic/pi-mono, August 2025.
- Acquired 2026-04-08 by Earendil, a Vienna public-benefit company founded 2025 by Armin Ronacher and Colin Daymond Hanna.
- npm package moved to `@earendil-works/pi-coding-agent` on 2026-05-07. Earendil says MIT stays.
- MCP landed in 0.99.0 (2026-09-29), reversing the "no MCP" stance. 1.0 shipped 2026-10-01.

**Status changes**
- **OpenCode:** company is Anomaly; released 2025-06-19 ([wal.sh], [techstackups]).
- **Goose:** moved from Block to the Linux Foundation's Agentic AI Foundation ([goose README][goose]), April 2026 per [gradually.ai].
- **Crush:** FSL-1.1-MIT, "Functional Source License, MIT Future License". Not open source today ([LICENSE][crushlic]).
- **Roo Code:** shut down May 15, archived ([repo][roo]); sunset announced 2026-04-20, pivot to Roomote ([morphllm]).
- **Kimi CLI (Python):** archived, replaced by Kimi Code CLI ([kimi-cli][kimicli]), whose TUI is built on `pi-tui` ([README][kimicode]).
- **Kilo CLI:** a fork of OpenCode ([README][kilo]).
- **Qwen Code:** began as Gemini CLI v0.8.2; stopped syncing at its v0.1 ([README][qwen]).
- **SWE-agent:** its team now recommends mini-swe-agent ([README][sweagent]).
- **Aider:** last feature release 0.86.0 (Aug 2025), one patch 0.86.2 (Feb 2026), no commits since 2026-05-22, one maintainer (Paul Gauthier), radar rating "Hold" ([rywalker], [rubinlake], [repo][aider]).
- **Amp:** closed. Spun out of Sourcegraph (Dec 2025), CLI-only (Feb 2026), editor extensions shut 2026-03-05. Single secondary source ([techstackups]).
- **Claude Agent SDK (TS):** "All rights reserved", Anthropic Commercial Terms ([LICENSE][casdklic]). Claude Code itself is closed; its repo is docs and issues only ([techstackups]).
- **DeepSeek Harness:** first published 2026-08-10, every release a prerelease (0.2.0-rc.2), built on the Cordis plugin framework ([wal.sh]). One secondary source; 281k stars with 0 open issues looks anomalous. Unverified.
- **Conflicts:** Hermes repo created 2025-07-22 vs "launched February 2026" ([hermes], [jimmysong]). wal.sh calls Codex "Proprietary"; repo and API say Apache-2.0, which is correct ([wal.sh], [codex]).

**Viability**
- **Viable:** Pi, OpenCode, Codex CLI, Goose, Gemini CLI, Qwen Code, Kilo, Cline, mini-swe-agent, OpenHands SDK, Hermes, Letta Code.
- **Not viable:** Roo, Kimi CLI Python (archived); Aider, Trae (stalled); Amp (closed); Crush (FSL blocks competing use for two years per version); Claude Agent SDK (proprietary, wraps a closed binary).

## 2. Extension surface

Can an extension add tools or change the system prompt without forking?

| Candidate | New tool | Change system prompt | Source |
|---|---|---|---|
| Pi | Yes, at runtime, no reload | Yes: per-turn replace, section patch, or `SYSTEM.md` | [ext] |
| OpenCode | Yes (`ctx.tool.transform`) | Yes, per request (`context` hook) | [plugin docs][ocplug] |
| Codex CLI | Via MCP / plugins | Not established | [danielvaughan][dv-build] |
| Goose | Via MCP | Not established | [README][goose] |
| Qwen Code | Via MCP, skills | Not established | [README][qwen] |
| Claude Agent SDK | Via MCP, plugins | Documented, details not fetched | [overview][casdk] |
| Letta Code | Skills, "mods" | Yes (memory blocks) | [README][letta] |
| mini-swe-agent | n/a (bash only; edit the class) | Edit config/template | [README][mini] |

### Pi
- **Four packages** ([zechner]): `pi-ai` (one API over many LLM providers), `pi-agent-core` (loop, tools, events), `pi-tui` (terminal UI), `pi-coding-agent` (CLI).
- **Measured:** [agent-loop.ts][pi-loop] 952 lines, [agent.ts][pi-agent] 623, [system-prompt.ts][pi-prompt] 228. Repo 29.3 MB TypeScript ([pi]).
- **Prompt** opens: "You are a coding assistant running inside pi, a coding agent harness." ([system-prompt.ts][pi-prompt])
- **Tools:** read, write, edit, bash. grep/find/ls exist, off by default ([zechner]).
- **Prompt files:** `SYSTEM.md` replaces the default; AGENTS.md / CLAUDE.md are appended ([eesel]).
- **Modes:** interactive, print/JSON (`pi -p`), RPC over stdin/stdout, SDK (`createAgentSession()`) ([eesel], [README][pi-readme]).
- **Not built in:** sub-agents, plan mode, permission prompts, to-dos, background bash. Examples exist as extensions ([zechner], [eesel]).
- **MCP in 1.0** goes through "Codemode", a sandboxed JS tool that keeps MCP schemas out of the prompt. Per server: codemode, deferred, direct or hidden ([eesel]).
- ~30 extension events; `tool_call` can veto; skills use `SKILL.md`; no shell hooks ([wal.sh]).

Extension API ([ext]):
- **Loading:** TypeScript files from `~/.pi/agent/extensions/` and `.pi/extensions/` (project, once trusted). `/reload` hot-reloads.
- **`pi.registerTool()`** also works after startup; the tool appears in the same session, no reload.
- **`before_agent_start`** receives the prompt plus structured sections and selected tools. Returning `systemPrompt` replaces it for that run.
- **Cache-aware patching:** section edits are diffed and sent as one small system message. A forced full prompt is a cache miss whenever it changes. (Prompt caching = the provider reuses an unchanged prefix cheaply.)
- **Also:** `setActiveTools`, `registerCommand`, `registerProvider`, `registerMcpServer`, `registerVirtualModel`, `appendEntry` (save state in the session), `ctx.compact()`, `ctx.reload()`, override built-ins, or run extension tools only.

### OpenCode
- Client/server; supports remote and Docker-sandboxed sessions ([techstackups]).
- Built-in `build` and `plan` agents plus a `general` subagent ([README][opencode]).
- Plugins load from `.opencode/plugins/`, `~/.config/opencode/plugins/`, npm or git; auto-reload ([plugins][ocplugins]).
- Hooks ([plugin docs][ocplug]):
  - Session: `fork`, `prompt`, `context`, `compaction`, `generate`, `title`, `model.request`, `http.request`, `retry`; tool `execute.before/after`; permission `evaluate`; shell `create.before`.
  - `context` runs before each model call and can edit prompt, tools and options. Request-only, so lasting changes need plugin-held state.
  - Tools via `ctx.tool.transform` + `editor.add(...)`; `ctx.tool.reload()` refreshes.
  - `compaction` can supply its own summary and skip the model call.
- Repo 53.4 MB TypeScript ([opencode]).

### Codex CLI
- Repo 86.9 MB, 96% Rust ([codex], [techstackups]). Forking is costly, and any agent self-edit needs a Rust rebuild.
- Plugins bundle skills, MCP servers, connectors and hooks; only `.codex-plugin/plugin.json` required ([dv-plugins], [thenewstack]).
- Hooks are PreToolUse/PostToolUse; skills are `SKILL.md` with YAML frontmatter ([dv-build]). Whether hooks can change the prompt: unknown.
- `codex app-server` powers clients like the VS Code extension ([mirror][appserver]), which is closed ([techstackups]).
- Prompt file measured at 68 lines / 6,647 bytes ([gpt_5_codex_prompt.md][codexprompt]).
- OpenAI's harness post returned 403, so Codex facts rest on third-party blogs ([openai]).

### mini-swe-agent
- "Some 100 lines of python": bash only, no tool-calling API, linear history, `subprocess.run` (swap for `docker exec` to sandbox) ([README][mini]).
- Measured: [default.py][minidefault] 190 lines (171 non-blank, non-comment). Repo 590 KB.

### Self-evolving designs
- **Letta Code** ([README][letta]): agents rewrite their own memory, skills, prompts and harness ("mods"); "designed to be self-configuring". Memory blocks drive the prompt; MemFS tracks context in git. Catch: Letta Cloud stores memory, identity and conversations by default; offline use unverified. 21.6 MB TS.
- **Hermes Agent** ([README][hermes]): "built-in learning loop" that creates and improves skills and searches past conversations. 40+ tools, subagents, MCP, six terminal backends (local, Docker, SSH, Modal, Daytona, Vercel Sandbox). A general agent, "not a coding copilot" ([docs][hermesdocs]). Heavy: 130.6 MB Python + 45.1 MB TS. "Rewrites skills every 15 tasks" is one secondary claim, not in primary docs ([ainauten]).
- **Qwen Code:** `/learn` turns docs or code into skills; agent can write skills (opt-in) ([README][qwen]).

### Others
- **Goose:** desktop, CLI, API; 70+ MCP extensions; custom distributions; 10.9 MB Rust + 3.5 MB TS ([goose]).
- **Gemini CLI:** extensions, MCP, headless; 23.0 MB TS ([gemini]).
- **Qwen Code:** auto-memory, skills, subagents, MCP, hooks, TS/Python/Java SDKs, HTTP + SSE daemon ([qwen]).
- **Crush:** LSP-aware, MCP, built-in skill to configure itself; 6.3 MB Go ([crush]).
- **Cline:** VS Code extension, headless-capable CLI, native app for models/plugins/MCP ([cline]).
- **Kimi Code:** plugin marketplace, `coder`/`explore`/`plan` subagents, hooks, ACP ([kimicode]).
- **OpenHands SDK:** Python SDK + REST/WebSocket server + TS client; custom tools, MCP, skills; 17.3 MB Python ([ohsdk]).
- **Claude Agent SDK:** "runs the Claude Code binary"; no "Claude Code" branding or claude.ai login without approval ([casdk]).
- **Trae Agent:** built for researchers to modify; `str_replace_based_edit_tool`, bash, trajectory recording ([trae]).

Not verified: loop line counts for Codex, OpenCode, Goose, Gemini CLI, Hermes, OpenHands; Goose/Cline/Gemini CLI hooks from primary docs.

## 3. Baseline token overhead

**Main benchmark** ([testdino]; tested 2026-10-08, updated 2026-11-05): prompt "Reply with the single word OK", headless, clean repo, no MCP/skills/instruction files, median of 3. All input tokens on the first call.

| Agent | Version | First-call input tokens | Cache reads on rerun |
|---|---|---|---|
| Kiro CLI | 2.28.0 | 31,798 (31,722 tool schemas) | not reported |
| Claude Code | 2.1.293 | 31,480 | 15,919-17,809 |
| Copilot CLI | 1.0.93 | 17,059 | 1,280-16,640 |
| Codex CLI | 0.161.0 | 14,768 | 12,544 |
| Qwen Code | 0.25.0 | 13,677 | 8,148 |
| OpenCode | 1.18.35 | 13,437 | 11,398 |
| Cursor CLI | 2026.10.01 | 13,174 | 3,840-13,056 |
| Gemini CLI | 0.59.0 | 9,290 (+828 routing call) | 4,066 |
| Cline CLI | 2.11.0 | 5,382 | 5,379 |
| Aider | 0.86.2 | ~2.5k (605 with "whole" format) | not reported |
| Pi | 0.73.1 | 1,894 | 0 |

- **Caveat:** different default models and four tokenizers; 5-10% gaps are ties.
- **Codex:** ~2,200 tokens uncached. Its 6.6 KB prompt is ~1.5-1.7k tokens (estimate), so most of the rest is likely tool schemas and environment.
- **Pi's zero cache reads:** <2k tokens is probably below providers' minimum cacheable size. Not a bug.
- **Pi 0.73.1** predates 1.0 (MCP, Codemode, deferred tools). No 1.x measurement exists.

**Other figures**
- **Systima** (July 2026, Sonnet 4.5; secondary coverage, original not opened) ([HN], [kunalganglani]):
  - Claude Code ~33,000 tokens before the user prompt vs OpenCode ~7,000 (4.7x).
  - Tool schemas: 27 tools ≈ 99,778 chars vs 10 tools ≈ 20,856 chars.
  - Prompt alone: ≈ 26,891 chars (~6.5k tokens) vs 8,811 chars (~2k).
  - Claude Code wrote up to 54x more cache tokens, blamed on a prefix that changes mid-session ([edenai]).
- **Pi's author:** prompt plus tools "below 1000 tokens" ([zechner]).
- **MCP cost:** Playwright MCP 21 tools = 13.7k tokens; Chrome DevTools MCP 26 tools = 18k (7-9% of context) ([zechner]).
- **Codemode** cuts MCP prompt tokens ~40% (vendor claim, unverified) ([eesel]).
- **Per task:** Gemini CLI ~432K tokens vs Claude Code ~261K ([techstackups]).
- **Conflicts:** OpenCode ~7k (July) vs 13,437 (Oct); Pi "below 1000" vs 1,894; Claude Code prompt 6.5k vs 12k vs "over 10,000" ([kunalganglani], [techstackups]). Versions, models and tokenizers differ.

**So:** tool-schema count is the main lever. Pi's four tools plus "read skills/docs on demand" is the proven low end. No baselines for Goose, Crush, Kilo, OpenHands, Hermes, Letta, Kimi Code, Trae or Claude Agent SDK.

## 4. Model flexibility

- **Multi-provider, local-capable:** Pi, OpenCode, Goose, Crush, Qwen Code, Hermes, mini-swe-agent, Aider. **Single-vendor:** Gemini CLI, Claude Agent SDK.
- **Pi:**
  - 30+ providers; 1,541 models across 41 providers per one article; add more via `registerProvider` ([eesel], [ext]).
  - `pi-ai` can switch provider mid-session (best-effort; thinking becomes tagged text). Reusable alone ([zechner]).
  - 1.0 added Anthropic cache warming and deferred tool loading ([eesel]).
  - 0.71.0 (2026-04-30) removed Gemini CLI and Antigravity logins; Claude subscriptions via Pi may bill per token ([eesel]).
- **OpenCode:** 75+ providers (bring your own key); Zen has 40+ curated models ([techstackups]).
- **Codex CLI:** Ollama and OpenAI-compatible local servers; 12,544 of 14,768 baseline tokens cached ([techstackups], [testdino]).
- **Goose:** 15+ providers incl. Ollama, OpenRouter, Bedrock; subscriptions via ACP ([goose]).
- **Crush:** Anthropic, OpenAI, Gemini, OpenRouter, Ollama; Charm's "Hyper" official ([crush]).
- **Qwen Code:** major APIs plus local (Ollama/vLLM), switchable at runtime ([qwen]).
- **mini-swe-agent:** any model via litellm, openrouter, portkey ([mini]).
- **Aider** 100+ via LiteLLM; **Gemini CLI** Gemini only; **Claude Code / SDK** Claude only (API, Bedrock, Vertex, Azure Foundry) ([techstackups]).
- **Hermes:** Nous Portal, OpenRouter, OpenAI, custom ([hermes]). **Letta:** own keys for OpenAI, Anthropic, Z.ai ([letta]). **Kimi Code:** Kimi default, others configurable ([kimicode]). **Trae:** OpenAI, Anthropic, Doubao, Azure, OpenRouter, Ollama, Gemini ([trae]). **Kilo:** "500+ models" ([kilo]).
- **Edit format is model-specific:** Codex's `apply_patch` failed 50.7% of patches on Grok 4 and 46.2% on GLM-4.7, so a Codex fork for open models needs a new edit tool ([harnessproblem]).
- Caching internals (breakpoints, TTLs) found only for Pi. OpenHands SDK and Cline provider lists unverified.

## 5. Benchmarks

Terminal-Bench 2.0: 89 tasks, at least five runs per model-harness pair ([danielvaughan][dv-tb]).

**Same model (Opus 4.6), different harness** ([danielvaughan][dv-tb])
- Claude Code 58.0% (#33), Terminus-KIRA 74.7%, Meta-Harness 76.4%, ForgeCode 81.8%.
- Terminus 2 (minimal tmux agent) rose 62.9% → 74.4% from community changes.
- A model generation adds 2-3 points; harness changes swung 16.
- ForgeCode's gains: reordered schema fields, flattened schemas, truncation reminders, a required reviewer pass. Meta-Harness (automated search over harness configs) is direct prior art.

**Other Terminal-Bench numbers**
- Codex + GPT-5.3-Codex 77.3%; Goose + Haiku 4.5 35.5%; Meta-Harness + Haiku 4.5 37.6% ([dv-tb]).
- Codex + GPT-5.5 82.2% (2026-04-23); "vix" + Opus 4.7 90.2% (2026-05-15), though the same article's table credits 90.2% to Claude Code ([ssojet]).
- Vals.ai on Terminus 2 (2026-06-04): GPT-5.5 73.20%, Opus 4.8 70.04% ([vals-tb]).
- Vendor harnesses said to inflate scores 4-12 points ([wetheflywheel]).
- Pi ran it with Opus 4.5 (leaderboard-eligible, as of 2025-12-02); score only in images ([zechner]).
- Letta Code: self-described "#1 model-agnostic open source agent" (Dec 2025) ([lettablog]) vs #48, 59.1% ±2.4 on a third-party list ([terminaltrove]).
- Conflicts: GPT-5.6 Sol at 91.9% per [llmreference] vs 90.2% top elsewhere. Terminal-Bench 2.1 is called more reliable ([codesota]).
- No verified rank for Pi, OpenCode, Goose, Gemini CLI, Qwen, Crush, OpenHands or Hermes.

**SWE-bench Verified**
- mini-swe-agent: ">74%"; Gemini 3 Pro hits 74% with it ([mini]). 65% "in 100 lines" in July 2025 ([sweagent]).
- The "Bash Only" board runs all models through mini-swe-agent on 500 tasks ([swebench]).
- Vals.ai (2026-09-01, not cross-checked): Opus 5 + mini 97.00%, DeepSeek V4 Pro 96.40%, GPT-5.6 Sol 96.20% ([vals-swe]).
- Vendor harnesses: Claude Code 80.9%, Codex ~80%, Gemini CLI (3.1 Pro) ~80.6%. Aider ~26% on SWE-bench Lite; its main benchmark is Aider Polyglot ([techstackups]).

**So:** a 190-line bash agent scoring mid-90s means SWE-bench Verified no longer separates harnesses. Use Terminal-Bench. Its winning changes were small and targeted, the kind a self-evolving harness could find.

## 6. Downsides

**Size and churn**
- **Codex:** 27,541 open issues+PRs; rust-v0.169.0 by 2026-11-13 from a repo created 2025-04-13 ([codex]); 0.121.0 (2026-04-15) → 0.162.0 (2026-10-08) ([wal.sh]).
- **OpenCode:** 4,015 open issues+PRs; v1.4.11 (2026-04-18) → 1.18.35 (2026-10-08) ([opencode], [wal.sh]).
- **Hermes:** 53,162 open issues+PRs; 175 MB of source ([hermes]).
- **Fork outcomes:** Qwen froze (stopped syncing); Kilo stays coupled (ongoing rebases). No first-hand merge-effort account found.

**Pi risks**
- **Fast API:** 0.65 → 0.80.3 in Q2 2026, then 1.0 (2026-10-01), 1.2.0 (mid-Oct), 1.5.2 (2026-11-10) ([wal.sh], [pi]).
- **Growing surface** since acquisition: MCP, Codemode, virtual models, full-screen TUI, Pi Durable. Pin a version or vendor `pi-agent-core` + `pi-ai`.
- **Contributions:** new contributors' issues and PRs auto-close, then get daily review ([README][pi-readme]).
- **No safety net:** runs with your permissions, no approvals, no sandbox; use a container/VM ([eesel], [wal.sh]). Author calls most safety features "security theater" ([zechner]).
- **Supply chain:** 11,394 Pi-tagged npm packages; one Reddit report of a VM compromised by a hijacked dependency; ecosystem called fragmented ([eesel]).
- **Sharing:** opt-in `pi-share-hf` asks users to publish OSS sessions to Hugging Face ([README][pi-readme]).

**License, vendor, telemetry**
- **Crush:** use only "for any Permitted Purpose"; each version becomes MIT later ([crushlic]).
- **Claude Agent SDK:** Commercial Terms, branding limits, no claude.ai login ([casdk]); plus the ~31-33k baseline and 54x cache writes ([testdino], [edenai]).
- **Gemini CLI:** free tier limited to Flash on 2026-03-25; README flags enterprise licensing and documents telemetry ([techstackups], [gemini]).
- **Letta Code:** state lives in Letta Cloud by default ([letta]).
- **Aider:** single maintainer, "Hold" ([rubinlake]).
- **Shutdown risk:** Roo Code (24k stars) closed with ~4 weeks' notice ([morphllm]).
- Telemetry defaults for Codex, OpenCode, Pi, Goose, Crush, Qwen not checked.

## 7. Pi's philosophy and fit

**Philosophy** ([zechner] unless noted)
- "If I don't need it, it won't be built." No hidden context; every model call is visible in the UI and session files.
- Original "no" list: no MCP (use CLIs with READMEs, or mcporter), no sub-agent tool (spawn `pi` via bash), no plan mode (PLAN.md), no to-dos (TODO.md), no background bash (tmux), no permission prompts ("YOLO").
- Ronacher: "the shortest system prompt of any agent that I'm aware of" ([ronacher]).
- README: skips sub-agents and plan mode; "Ask Pi to build what you want" ([pi-readme]).

**Self-extension in practice** ([ronacher])
- "You ask the agent to extend itself." The agent wrote all his extensions to spec.
- Hot reload lets it write, reload and test an extension in a loop.
- Sessions are trees: a side branch can fix a broken tool, then return with a summary.
- Original reason for no MCP: tools load at session start, so reloading them breaks the cache or confuses the model.

**Built on Pi**
- **OpenClaw** uses Pi as its coding agent ([ronacher], [pi-readme]); 394,485 stars ([openclaw]). Whether it tracks upstream: unverified.
- **oh-my-pi** adds LSP for 40 languages, Python, browser automation, subagents ([techstackups]); 39,058 stars ([omp]).
- **Kimi Code CLI** TUI is `pi-tui` ([kimicode]).
- 3.17M monthly npm downloads ([techstackups]).

**Goals mapped to Pi** ([ext])
- "Adds its own tools" → `registerTool` in an agent-written extension.
- "Rewrites its own prompts" → `SYSTEM.md` or `before_agent_start` section edits.
- No core change needed. Missing: an evaluation loop deciding what to keep.

**Ranked fit** (analysis)
1. **Pi extension** (or vendor `pi-ai` + `pi-agent-core`): lowest overhead, self-extension is the intended workflow, cache-aware runtime changes, MIT.
2. **OpenCode plugin:** full tool and per-request prompt control, bigger community; ~7-13k baseline, much larger core.
3. **From scratch** on `pi-ai` or LiteLLM, mini-swe-agent as reference loop: full control; must rebuild edit tool, compaction, TUI.
4. **Letta Code:** self-rewriting is its purpose; cloud-coupled, small community.
5. **Codex fork:** best OpenAI-model benchmarks; Rust rebuilds and merge cost fight self-edits.

No independent test found of whether agent-written Pi extensions improve results, nor any Pi vs Letta/Hermes comparison.

## 8. Building from scratch

**The loop is small**
- Thorsten Ball: an editing agent in under 400 lines of Go, three tools (`read_file`, `list_files`, `edit_file`). "An LLM, a loop, and enough tokens"; the rest is "elbow grease" ([ampcode]).
  - `edit_file` is string replace (`path`, `old_str`, `new_str`) because Claude 3.7 "loves replacing strings".
  - Left to do: editor integration, prompt tuning, UI, better tools, multi-agent.
- mini-swe-agent: used by Meta, NVIDIA, IBM, Princeton, Stanford ([mini]). Terminus 2 hit 74.4% (section 5). Pi's loop is 952 lines.

**The hard parts**
- **Edit tool**, the biggest single variable ([harnessproblem]):
  - 16 models, 3 runs × 180 tasks: changing only the edit format moved success up to +64.6 points and cut output tokens up to 61%.
  - Grok Code Fast 1: 6.7% → 68.3%. GPT-5.1 Codex Mini: 60.0% → 77.5%.
  - `str_replace` needs exact old text incl. whitespace; `apply_patch` fails on untrained models; Cursor uses a fine-tuned 70B model to merge edits.
  - Make edit format swappable per model. (Its code is at `can1357/omp`; link to oh-my-pi unconfirmed.)
- **Provider quirks** ([zechner]): `store` field, `max_tokens` vs `max_completion_tokens`, `developer` role, `reasoning_effort`, reasoning in different fields, uneven usage reporting, Google not streaming tool calls, weak abort. Cross-provider handoff is best-effort; signed thinking blobs must be replayed.
- **Caching**, the core tension for self-evolution, since every new tool or prompt edit changes the prefix:
  - Forced prompt changes are full misses; Pi patches only changed sections ([ext]).
  - Mid-session prefix changes caused 54x more cache writes in Claude Code ([edenai]).
  - Reloading tools mid-session breaks cache or confuses the model ([ronacher]).
  - Pi's section patching and deferred/Codemode tools already solve this; a scratch build re-invents them.
- **Compaction** (summarizing old context): first-class hook in Pi (`ctx.compact()`) and OpenCode ([ext], [ocplug]).
- **Sandboxing:** Pi has none; Claude Code's OS sandbox (`@anthropic-ai/sandbox-runtime`, `srt`) is open source and reusable ([eesel], [wal.sh]).
- **TUI:** full-screen vs scrollback trade-offs; flicker in some terminals like VS Code ([zechner]).
- **Small details pay:** ForgeCode's schema tweaks; Meta-Harness saved 2-5 exploration turns by snapshotting the environment first ([dv-tb]).

**So:** the loop takes days; matching edits, providers, caching and TUI takes months. Reusing `pi-ai` and `pi-tui` (as Kimi Code did) removes two of the four costly pieces. No person-week estimate or compaction/sandbox ablation was found.

## Sources

[aider]: https://github.com/Aider-AI/aider
[ampcode]: https://ampcode.com/how-to-build-an-agent
[ainauten]: https://news.ainauten.com/en/story/how-hermes-ai-agent-learns-from-its-own-mistakes-rewrites-its-own-skills-after-every-15-tasks
[appserver]: https://forge.lthn.ai/core/core-agent-ide/blame/branch/dev/codex-rs/app-server/README.md
[casdk]: https://code.claude.com/docs/en/agent-sdk/overview
[casdklic]: https://github.com/anthropics/claude-agent-sdk-typescript/blob/main/LICENSE.md
[casdkpy]: https://github.com/anthropics/claude-agent-sdk-python
[casdkts]: https://github.com/anthropics/claude-agent-sdk-typescript
[cline]: https://github.com/cline/cline
[codesota]: https://www.codesota.com/benchmark/terminal-bench
[codex]: https://github.com/openai/codex
[codexprompt]: https://github.com/openai/codex/blob/main/codex-rs/core/gpt_5_codex_prompt.md
[crush]: https://github.com/charmbracelet/crush
[crushlic]: https://github.com/charmbracelet/crush/blob/main/LICENSE.md
[dsh]: https://github.com/deepseek-ai/deepseek-harness
[dv-build]: https://codex.danielvaughan.com/2026/04/10/building-codex-cli-plugin
[dv-plugins]: https://codex.danielvaughan.com/2026/03/30/codex-cli-plugin-system/
[dv-tb]: https://codex.danielvaughan.com/2026/04/09/harness-performance-terminal-bench/
[edenai]: https://www.edenai.co/post/claude-code-vs-opencode-the-33k-token-overhead-gap
[eesel]: https://www.eesel.ai/blog/pi-coding-agent
[ext]: https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/extensions.md
[forge]: https://github.com/tailcallhq/forgecode
[gemini]: https://github.com/google-gemini/gemini-cli
[goose]: https://github.com/aaif-goose/goose
[gradually.ai]: https://www.gradually.ai/en/harnesses/
[harnessproblem]: https://stencil.so/blog/the-harness-problem
[hermes]: https://github.com/NousResearch/hermes-agent
[hermesdocs]: https://hermes-agent.nousresearch.com/docs
[HN]: https://hn.svelte.dev/item/48883275
[jimmysong]: https://jimmysong.io/ai/hermes-agent
[kilo]: https://github.com/Kilo-Org/kilocode
[kimicli]: https://github.com/MoonshotAI/kimi-cli
[kimicode]: https://github.com/MoonshotAI/kimi-code
[kunalganglani]: https://www.kunalganglani.com/blog/opencode-vs-claude-code-token-overhead
[letta]: https://github.com/letta-ai/letta-code
[lettablog]: https://www.letta.com/blog/terminal-bench/
[llmreference]: https://www.llmreference.com/benchmark/terminal-bench-2-0
[mini]: https://github.com/SWE-agent/mini-swe-agent
[minidefault]: https://github.com/SWE-agent/mini-swe-agent/blob/main/src/minisweagent/agents/default.py
[morphllm]: https://www.morphllm.com/roo-code
[ocplug]: https://opencode.ai/docs/build/plugins/server
[ocplugins]: https://opencode.ai/docs/plugins/
[ohsdk]: https://github.com/OpenHands/software-agent-sdk
[omp]: https://github.com/can1357/oh-my-pi
[openai]: https://openai.com/index/unlocking-the-codex-harness
[openclaw]: https://github.com/openclaw/openclaw
[opencode]: https://github.com/anomalyco/opencode
[openhands]: https://github.com/OpenHands/OpenHands
[pi]: https://github.com/earendil-works/pi
[pi-agent]: https://github.com/earendil-works/pi/blob/main/packages/agent/src/agent.ts
[pi-loop]: https://github.com/earendil-works/pi/blob/main/packages/agent/src/agent-loop.ts
[pi-prompt]: https://github.com/earendil-works/pi/blob/main/packages/coding-agent/src/core/system-prompt.ts
[pi-readme]: https://github.com/earendil-works/pi/blob/main/packages/coding-agent/README.md
[qwen]: https://github.com/QwenLM/qwen-code
[ronacher]: https://lucumr.pocoo.org/2026/1/31/pi/
[roo]: https://github.com/RooCodeInc/Roo-Code
[rubinlake]: https://rubinlake.com/en/technology-radar/developer-ai-and-delivery/aider
[rywalker]: https://rywalker.com/research/aider
[ssojet]: https://ssojet.com/blog/best-cli-coding-agents-ranked
[sweagent]: https://github.com/SWE-agent/SWE-agent
[swebench]: https://www.swebench.com/bash-only.html
[techstackups]: https://techstackups.com/comparisons/coding-agent-harness-comparison-2026/
[terminaltrove]: https://terminaltrove.com/ai-coding-agents/letta-code/
[thenewstack]: https://thenewstack.io/openais-codex-gets-plugins/
[trae]: https://github.com/bytedance/trae-agent
[vals-swe]: https://www.vals.ai/benchmarks/swebench
[vals-tb]: https://vals.ai/benchmarks/terminal-bench-2
[wal.sh]: https://wal.sh/research/2026-q2-cli-coding-agents/
[wetheflywheel]: https://wetheflywheel.com/en/guides/ai-coding-agent-benchmark-terminal-bench/
[zechner]: https://mariozechner.at/posts/2025-11-30-pi-coding-agent/
[testdino]: https://testdino.com/blog/harness-overhead-benchmark
