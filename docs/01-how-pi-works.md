# How Pi works

Read against Pi's source and docs at commit `22fc026` (2026-11-15, v1.5.x line), repo [earendil-works/pi](https://github.com/earendil-works/pi).
File paths below are relative to that repo.

## One-paragraph mental model

Pi is a **small loop around a model**. You type a message. Pi builds a request from a **system prompt**, the **conversation so far**, and a **list of tools**. It sends the request to a provider. The model answers with text and/or **tool calls**. Pi runs the tools, appends the results, and asks the model again. It stops when the model answers without calling a tool. Everything else is built around that loop: saving the conversation, shrinking it when it gets too long, and letting your own TypeScript code hook into each step.

```mermaid
flowchart LR
    U[Your message] --> R[Build request:<br/>system prompt + history + tools]
    R --> M[Model]
    M -->|text only| D[Done]
    M -->|tool calls| T[Run tools]
    T -->|append results| R
```

## The pieces (packages)

Pi is a monorepo. The parts that matter, bottom to top:

| Package | npm name | What it does |
|---|---|---|
| `packages/ai` | `pi-ai` | One API over ~40 providers (Anthropic, OpenAI, Google, DeepSeek, Fireworks, Cerebras, Bedrock, local…). Handles auth, streaming, token and cost counting, prompt caching, and switching models mid-conversation. |
| `packages/agent` | `pi-agent-core` | The agent loop itself: send request, run tools, repeat, emit events. No terminal, no files. |
| `packages/coding-agent` | `pi-coding-agent` | The `pi` CLI: built-in coding tools, system prompt, sessions, compaction, extensions, skills, trust. |
| `packages/tui` | `pi-tui` | Terminal UI library (Kimi Code reuses it). |
| `packages/codemode` | `pi-codemode` | Runs model-written JavaScript in a QuickJS sandbox that can only call tools. |
| `packages/mcp` | — | MCP support, added in 0.99 / 1.0. |
| `packages/evals` | — | Pi's own eval runner: runs each case in Docker with and without a change and reports the lift. |
| `packages/telemetry` | `pi-telemetry` | Counters, spans and histograms with no backend attached. |
| `packages/durable` | `pi-durable` | Experimental crash-safe harness. |

Two of these matter directly for this project. **`pi-ai` + `pi-agent-core`** is the escape hatch if we ever outgrow the CLI. **`packages/evals`** is a working with/without comparison runner we can study before building our own evaluator.

## 1. The agent loop

Source: `packages/agent/src/agent-loop.ts`, function `runLoop` (about 170 lines of the file's 952).

- **Turn**: one model request plus running every tool call in that answer.
- **Run**: turns repeat while the model keeps calling tools.
- **Two nested loops**:
  - **Inner loop**: runs turns while there are tool calls or **steering messages**, meaning things you typed while the agent was working.
  - **Outer loop**: when the agent would stop, it checks for **follow-up messages** queued for "after you're done" and goes again.
- **Hooks around every turn**:
  - `prepareNextTurn` runs between turns and is where compaction happens.
  - `prepareRequest` can change the model or context just before sending.
  - `finishTurn` can force the run to end or continue.
- **Tool calls run in parallel by default.** Sibling calls are checked one by one, then executed together. File edits go through a **per-file queue** (`withFileMutationQueue`) so two edits to the same file can't overwrite each other.
- **Truncated answers are not executed.** If the model hit its output limit (`stopReason: "length"`), all its tool calls are failed rather than run with possibly cut-off arguments.
- **Errors and aborts** end the run immediately.

## 2. What the model actually sees

Every request has three parts.

### a. The system prompt (`packages/coding-agent/src/core/system-prompt.ts`, 228 lines)

The prompt is built as **named sections**, each wrapped in an XML-style tag so later updates can target one section:

| Section | Content |
|---|---|
| `preamble` | "You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code." |
| `<tools>` | One line per active tool that provides a `promptSnippet`. |
| `<rules>` | Bullet rules: tool-specific `promptGuidelines`, plus "Be concise" and "Show file paths clearly". |
| `<docs>` | Where Pi's own docs live, so it can read them when asked about itself. |
| `<addendum>` | From `--append-system-prompt` / `APPEND_SYSTEM.md`. |
| `<project_context>` | Contents of `AGENTS.md` / `CLAUDE.md` files found for the project. |
| `<skills>` | Name, description and path of each skill — **not** the skill body. |
| `<cwd>` | Working directory. |
| custom | Any extra sections an extension adds. |

- **`SYSTEM.md` replaces the default preamble** (including the tools, rules and docs sections) with your own text.
- **This is why Pi is cheap:** the whole default prompt is a few hundred tokens. One measurement put Pi's first call at **1,894 tokens**, against 31,480 for Claude Code (on an older Pi version).

### b. Tool definitions

- **Four tools on by default**: `read`, `bash`, `edit`, `write` (`packages/coding-agent/src/core/tools/`).
- **`grep`, `find`, `ls`** exist but are off by default; the rules tell the model to use `bash` for those.
- **`edit` is exact-text replacement.** It takes a path and an array of `{oldText, newText}`. Each `oldText` must match a unique, non-overlapping region of the *original* file. No diffs or line numbers.

### c. Conversation history

The current branch of the session (see §3), converted into user, assistant and tool-result messages.

## 3. Sessions: a tree, saved as JSONL

Docs: `docs/sessions.md`, `docs/session-format.md`.

- **Storage:** every session is a **JSONL file** under `~/.pi/agent/sessions/`, grouped by working directory.
- **Structure:** entries form a **tree**. Each entry has an id and a parent id. Going back to an earlier message and typing something new creates a **branch**; nothing is deleted.
- **Active branch:** only the branch you're on is sent to the model.
- **Navigation:** `/tree` moves between branches, `/fork` copies into a new session file, `/clone` copies the current branch.
- **Extension data:** extensions can write their own entries (`pi.appendEntry`) into the same file. These are **not** sent to the model.

**Why this matters to us:** these session files are a free, structured log of every model call, tool call, result and error. The telemetry phase reads them; nothing needs to be instrumented from scratch.

## 4. Compaction: shrinking long conversations

Docs: `docs/compaction.md`.

- **Trigger:** `context tokens > context window − reserveTokens` (default reserve **16,384**), or a manual `/compact`.
- **Cut point:** Pi walks back from the newest message, keeping about **20,000 tokens** of recent history (`keepRecentTokens`).
- **Summary:** everything older is summarised by the model into a structured summary, which builds on any previous summary.
- **Non-destructive:** the summary is saved as a `CompactionEntry`; the original messages stay in the file and are simply no longer sent.
- **Timing:** it runs **between turns**, after tool results are in and before the next request.
- **Overflow recovery:** if the provider rejects a request for being too long, Pi compacts and retries once.
- **Cache:** summary requests don't write to the prompt cache, since they're one-offs.
- **Extension hook:** `session_before_compact` can cancel compaction or supply its own summary (see `examples/extensions/custom-compaction.ts`).

## 5. Extensions: how you change Pi without forking it

Docs: `docs/extensions.md` (3,367 lines — the most important file to read).

### What an extension is

An extension is a **TypeScript file that exports one function**. Pi calls that function with an `ExtensionAPI` object (`pi`). You use it to register tools, commands and event handlers. Extensions run **inside the Pi process with your full permissions**.

```ts
export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => { /* inspect, change or block a call */ });
  pi.registerTool({ name: "greet", description: "...", parameters: ..., execute: async () => ... });
  pi.registerCommand("hello", { handler: async (args, ctx) => { ... } });
}
```

### Where they load from

- **Global:** `~/.pi/agent/extensions/*.ts` (or a subfolder with `index.ts`).
- **Project:** `.pi/extensions/...`, loaded only after you mark the project as trusted.
- **One-off:** `pi -e ./file.ts`.
- **Packages:** listed in `settings.json`, as `npm:` or `git:` entries.

### The events you can hook (the ones that matter here)

| When | Event | What it can do |
|---|---|---|
| Session opens / reloads | `session_start` | Restore state, register tools |
| Before a run | `before_agent_start` | **Edit the system prompt** and inject a message |
| Before every model request | `context` | Filter or rewrite the history sent (not the prompt) |
| Before every model request | `context_with_system` | Full control, including system messages |
| Before / after the HTTP call | `before_provider_request`, `after_provider_response` | Inspect or replace the raw payload |
| Before a tool runs | `tool_call` | **Block** it or **change its arguments** |
| After a tool runs | `tool_result` | **Change the result** (e.g. truncate output) |
| Every tool call, finished | `tool_execution_end` | Observe every call, including failed and blocked ones |
| End of each turn | `turn_end` | Append entries, request another turn |
| Agent fully idle | `agent_settled` | Safe point for after-the-run work (e.g. reload) |
| Compaction | `session_before_compact` | Cancel or customise |
| Session closes | `session_shutdown` | Flush state |

About 30 events exist in total. The lifecycle diagrams are in `docs/extensions.md` under "Lifecycle Overview".

### The three primitives a self-evolving harness needs

**1. Adding tools at runtime.**
- `pi.registerTool()` works **after startup**, from any handler. The new tool is available **in the same session without a reload**.
- `pi.setActiveTools()` turns tools on and off.
- There is no "unregister". To withdraw a tool, re-register it with `exposure: "hidden"`.
- **Exposure modes:**
  - `direct`: the model sees the tool.
  - `deferred`: findable via the built-in `tool_search`, so its schema costs no tokens until needed.
  - `codemode`: callable only from code-mode scripts.
  - `hidden`: withdrawn.
- See `examples/extensions/dynamic-tools.ts`.

**2. Changing the prompt — without breaking the cache.**
- In `before_agent_start` you get the structured prompt options (`sections`, `selectedTools`, `promptGuidelines`, …) and can change them.
- **Cache-safe path:** if you edit *sections*, Pi diffs them against what the model already has and appends **one small patch message** with only the changed sections (`diffSystemPromptSections` in `system-prompt.ts`). The cached prefix survives.
- **Cache-breaking path:** returning a whole new `systemPrompt` (or `forceSystemPrompt`) replaces everything and is a **cache miss every time it changes**.
- **Rule for us:** learned rules go in as **section edits**, never as full replacements.

**3. Reloading code the agent wrote.**
- `/reload` (or `ctx.reload()` from a command) reloads extensions, skills, prompts and context files.
- **Tools can't trigger a reload themselves**, and Pi can't reload mid-run. The documented pattern (`examples/extensions/reload-runtime.ts`):
  1. A tool sets a flag.
  2. An `agent_settled` handler sees the flag and sends `/reload-runtime`.
- Code after `await ctx.reload()` still runs the *old* version, so treat reload as the last thing a handler does.

### Keeping state

- **State that should follow branches** goes in a tool result's `details` field; rebuild it from `ctx.sessionManager.getBranch()` on `session_start` and `session_tree`.
- **State that the model must never see** goes in `pi.appendEntry()`.

### Other useful surface

- **Commands:** `pi.registerCommand` adds slash commands.
- **Providers and models:** `pi.registerProvider` adds models; `pi.setModel` and `pi.setThinkingLevel` switch them.
- **Running commands:** `pi.exec` runs a command.
- **Tools calling tools:** `ctx.executeTool` lets one tool call another; nested calls never enter the model's context.
- **Context helpers:** `ctx.getContextUsage()`, `ctx.compact()`, `ctx.getSystemPrompt()`.
- **Example files** in `examples/extensions/`:
  - `permission-gate.ts`, `protected-paths.ts`, `confirm-destructive.ts`: safety.
  - `git-checkpoint.ts`, `auto-commit-on-exit.ts`: rollback.
  - `subagent/`, `plan-mode/`, `todo.ts`: features Pi deliberately leaves out of core.
  - `custom-compaction.ts`, `trigger-compact.ts`: context control.

## 6. Skills: instructions loaded only when needed

Docs: `docs/skills.md`. Pi follows the open Agent Skills spec (same `SKILL.md` format as Claude Code).

- **Format:** a skill is a folder with `SKILL.md` (frontmatter `name` + `description`, then instructions), plus optional `scripts/`, `references/`, `assets/`.
- **Locations:** `~/.pi/agent/skills/`, `.pi/skills/`, `~/.agents/skills/`, `.agents/skills/`.
- **Progressive disclosure:**
  - At startup only the **name, description and path** go into the prompt.
  - The model reads the full `SKILL.md` with `read` when it decides a task matches.
  - `/skill:name` forces it.
- **Editing:** after changing a skill mid-session, run `/reload`.

**Why this matters to us:** skills are the cheapest place to put learned knowledge. They cost ~one line each until used and never touch the cached prefix. That makes them the natural home for promoted tools and repo-specific playbooks.

## 7. Ways to run it

- **Interactive** — the normal terminal UI.
- **Print** — `pi -p "prompt"` runs once and prints the answer.
- **JSON** — `--mode json` streams every event as JSONL. Useful for logging.
- **RPC** — `--mode rpc` takes JSONL commands on stdin and writes events to stdout. Useful for driving Pi from a script or an eval runner.
- **SDK** — `createAgentSession()` runs Pi inside your own Node process.

All five share the same loop, sessions and extensions. **Print, JSON and RPC are how an evaluator will drive Pi headlessly.**

## 8. Trust and safety (read before running it)

Docs: `docs/security.md`.

- **No sandbox and no approval prompts by default.** Tools run with your user's permissions.
- **Containment is up to you:** Pi's own docs say a container or VM is "usually the strongest practical option" (`docs/containerization.md`).
- **Project trust:**
  - **Gated:** project `.pi/` extensions, skills, settings and `SYSTEM.md` load only after you trust the folder.
  - **Not gated:** `AGENTS.md` / `CLAUDE.md` **always load**, trusted or not.
- **Extensions and npm packages are arbitrary code.** One user reported a compromised VM from a hijacked dependency.
- **For this project specifically:** the agent will be writing code that Pi then loads into its own process. That must happen **inside a container**, and promotions must go through **git review**.

## 9. How Pi maps onto our project

| What we need | Pi primitive | Where |
|---|---|---|
| Log every failure | Session JSONL + `tool_execution_end`, `turn_end`, `agent_settled` | §3, §5 |
| Agent writes a new tool | Agent writes an extension file → `/reload`, or `pi.registerTool()` live | §5 primitive 1, 3 |
| Keep tools cheap | `exposure: "deferred"` + `tool_search` | §5 |
| Learned rules in the prompt | `before_agent_start` → edit `sections` / `promptGuidelines` | §5 primitive 2 |
| Repo knowledge | Skills (`.pi/skills/`) | §6 |
| Block bad actions / protect the grader | `tool_call` → `{ block: true }` | §5 |
| Trim noisy tool output | `tool_result` | §5 |
| Run evals headlessly | `pi -p`, `--mode json`, `--mode rpc` | §7 |
| Compare with vs. without a change | Study `packages/evals` | Packages |

## 10. Things that surprised me in the source

- **Pi tells the model where its own docs are.** The rule "Before implementing harness changes, read the relevant docs and examples in full" is in the default prompt. Self-extension is designed in, not bolted on.
- **Tool changes are declared as deltas in the transcript.** Adding a tool mid-session appends a system message with `toolsAdded` / `toolsRemoved` rather than resending everything (`declareToolChanges` in `agent-loop.ts`).
- **Providers that can't accept mid-conversation system messages** get the whole prompt replayed. That costs one cache miss per change, so a cache-safe design still depends on the model and provider.
- **"Minimal" is eroding.** MCP, codemode, deferred tools, virtual models and durable sessions were all added in 2026. The core prompt is still tiny, but the surface area is growing fast; we pin a version.

## What to read in the source, in order

1. `packages/coding-agent/docs/how-pi-works.md` — 49 lines, the official overview.
2. `packages/coding-agent/src/core/system-prompt.ts` — the whole prompt, 228 lines.
3. `packages/agent/src/agent-loop.ts`, function `runLoop` — the loop.
4. `packages/coding-agent/src/core/tools/edit.ts` and `bash.ts` — how tools are defined.
5. `packages/coding-agent/docs/extensions.md` — Quick Start, Lifecycle Overview, `before_agent_start`, `registerTool`, Dynamic Tool Loading, Tool Exposure, `ctx.reload()`.
6. `packages/coding-agent/examples/extensions/` — `dynamic-tools.ts`, `reload-runtime.ts`, `permission-gate.ts`, `git-checkpoint.ts`, `custom-compaction.ts`.
7. `packages/coding-agent/docs/skills.md`, `compaction.md`, `session-format.md`.
8. `packages/evals/README.md` — before designing our evaluator.
