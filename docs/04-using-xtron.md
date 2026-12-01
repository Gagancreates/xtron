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

## How it is put together

| File | Part |
|---|---|
| `src/index.ts` | The Pi extension: loads what was learned, saves tokens, logs the session |
| `src/analyse.ts` | Finds struggles, no model |
| `src/trim.ts` | Shortens long output, `doc_section` |
| `src/learn.ts` | One proposal per repeated struggle, the log check, the monthly cap (30 calls, $5) |
| `src/sandbox.ts` | Runs learned scripts: repo and temp only, no internet, no secrets |
| `src/trial.ts` | On/off trials, keep or remove, watching kept changes |
| `src/import-claude.ts` | Past Claude Code sessions |

Data, outside every repo: `~/.harness/repos/<repo>/` (changes, with git history), `~/.harness/logs/<repo>/` (sessions, secrets redacted by pattern), `~/.harness/backups/`.

## Rules it follows

- **Propose:** a struggle in 2+ sessions and 5%+ of them, costing 800+ tokens each time. At most 3 trials at once.
- **Log check:** worth it in past sessions; patterns match real cases; scripts pass a blocklist and a sandboxed self-test.
- **Trial:** balanced on and off. Keep when 5+5 sessions that faced the struggle cost at least 20% less and it is unlikely to be luck. Remove when clearly worse after 3+3, or still unclear at 10+10.
- **New model:** kept changes go back on trial.
- **Never changed by learning:** anything in `src/`.

## Limits

- **Rewriting its own extension code is not built.** Such code would run with your full access, unread, and the sandbox cannot contain it.
- The sandbox is macOS only; elsewhere learned tools don't run unless `XTRON_IN_CONTAINER=1`. It allows local network ports.
- Notes and hooks come from a model reading logs. Text planted in a log could influence them.
- Redaction is by pattern and can miss unusual secrets.
- Costs per struggle are estimates from output sizes, not exact tokens.
- Files changed outside the repo by the agent itself (not by learned tools) are not limited: Pi runs as you.
