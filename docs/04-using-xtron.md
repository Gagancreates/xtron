# Using Xtron

Built 2026-12-01 on Pi 1.6.1 (pinned in `package.json`).

## Every day

```bash
cd ~/Developer/rowboat
xtron
```

Same options as `pi`, and your existing Pi login. Defaults: Opus 5.5 at medium. Start a **new session for each task** and quit normally: sessions are counted, and Xtron learns, when they end.

| Command | What it does |
|---|---|
| `/xtron` (inside a session) | What it has learned here, and tokens saved |
| `/xtron undo <id>` or `xtron undo <id>` | Remove a change, from the next session |
| `xtron status` | Changes, trials and repeated struggles |
| `xtron log` | What it has been doing |
| `XTRON_OFF=1 xtron` | Plain Pi |
| `XTRON_COMPACT_AT=0 xtron` | Turn off early shortening of long chats (or give another limit, 50000 or more) |

## How it is put together

| File | Part |
|---|---|
| `src/index.ts` | The Pi extension: loads what was learned, saves tokens, logs the session |
| `src/analyse.ts` | Finds struggles, no model |
| `src/trim.ts` | Shortens long output, `doc_section` |
| `src/compact.ts` | Shortens long chats at 200k tokens, where Pi alone waits for about 984k |
| `src/learn.ts` | One proposal per repeated struggle, the log check, the monthly cap (30 calls, $5) |
| `src/sandbox.ts` | Runs learned scripts: repo and temp only, no internet, no secrets |
| `src/trial.ts` | On/off trials, keep or remove, watching kept changes |
| `src/import-claude.ts` | Past Claude Code sessions |

Data, outside every repo: `~/.harness/repos/<repo>/` (changes, with git history), `~/.harness/logs/<repo>/` (sessions, secrets redacted by pattern), `~/.harness/backups/`.

## Rules it follows

- **Propose:** a struggle in 2+ sessions and 5%+ of them, costing 800+ tokens each time. At most 3 trials at once.
- **Log check:** worth it in past sessions; patterns match real cases; scripts pass a blocklist and a sandboxed self-test.
- **Trial:** balanced on and off. Keep when 5+5 sessions that faced the struggle cost at least 20% less and it is unlikely to be luck. Remove when clearly worse after 3+3, or still unclear at 10+10.
- **Long chats (fixed rule, not learned, since 2026-12-15):** past 200k tokens Pi replaces the older part with a summary and keeps about the last 20k. A replay of the first 15 sessions ($63.30) put the total at $47-53 with it, nearly all from one $32 session. The replay cannot show whether the work stays as good. Sessions before and after this date are not directly comparable.
- **New model:** kept changes go back on trial.
- **Never changed by learning:** anything in `src/`.

## Limits

- **Rewriting its own extension code is not built.** Such code would run with your full access, unread, and the sandbox cannot contain it.
- The sandbox is macOS only; elsewhere learned tools don't run unless `XTRON_IN_CONTAINER=1`. It allows local network ports.
- Notes and hooks come from a model reading logs. Text planted in a log could influence them.
- Redaction is by pattern and can miss unusual secrets.
- Costs per struggle are estimates from output sizes, not exact tokens.
- Files changed outside the repo by the agent itself (not by learned tools) are not limited: Pi runs as you.
