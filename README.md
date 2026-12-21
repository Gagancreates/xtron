# Xtron

A self-evolving coding harness, built as a [Pi](https://github.com/earendil-works/pi) extension. It watches your sessions, proposes small fixes for your repo, and keeps only the ones that prove they save tokens.

> **Status: work in progress.** The full loop runs: watch, propose, trial, keep or drop. In the first round it had not yet proven a fix of its own. What did help was a built-in rule that shortens long chats. See [Results so far](#results-so-far).

## What it does

- **Shortens long chats.** Past 200k tokens, older messages are replaced by a summary and about the last 20k tokens are kept. Pi alone waits until the model's window is nearly full (about 984k on Opus 5.5).
- **Trims long output.** Long command output and whole markdown files are cut before they reach the model. The full text stays on disk for the session.
- **Looks for repeated struggles.** After each session it checks the log for things that keep wasting tokens in this repo, such as huge `cat` output.
- **Proposes one small fix.** A model suggests a note, a setting, a hook on shell commands, or a small script.
- **Trials it.** The fix is on in some sessions and off in others. It is kept only if it clearly helps.

It changes the setup around the model, never the model itself, and it never edits its own code.

## Requirements

- **Node** 22.19 or newer, and **git**
- **An Anthropic login or API key** for the default model, Claude Opus 5.5. Use `--model` for another one.
- **macOS**, for learned scripts. They run in the macOS sandbox. On Linux everything else is meant to work, but it is untested and learned scripts won't run. Windows is not supported.

## Install

```bash
git clone https://github.com/Gagancreates/xtron.git
cd xtron
npm ci
npm link
```

`npm ci` installs the pinned Pi version (1.6.1) inside this folder. `npm link` puts `xtron` on your PATH and points it at this folder, so keep the folder.

`npm ci` also reports 5 known vulnerabilities in packages the pinned Pi uses. The critical ones affect only Windows. The others (one high, one moderate) are fixed in newer Pi versions, which Xtron has not been tested with.

Then start it in any git repo:

```bash
cd ~/your-project
xtron
```

The first time, run `/login` inside the session to connect your account. If you already use Pi, your login is picked up.

To uninstall, run `npm rm -g xtron`, then delete this folder. Delete `~/.harness` too if you want its data gone.

## Use

`xtron` takes the same options as `pi`. It starts Opus 5.5 at medium thinking unless you pass `--model` or `--thinking`. Start a new session for each task and quit normally, because Xtron logs and learns when a session ends.

| Command | What it does |
|---|---|
| `xtron status` | Fixes, trials and repeated struggles in this repo |
| `xtron log` | Recent activity, including each time a chat was shortened |
| `xtron undo <id>` | Drop a fix. It is off from your next session and that struggle is not tried again |
| `xtron learn` | Look for a fix now |
| `xtron import <dir>` | Learn from past Claude Code sessions, for example `~/.claude/projects` (see the note below) |
| `/xtron`, `/xtron undo <id>` | The same status and undo, inside a session |

**Import** reads every project folder inside the one you give it and files them all under the current repo. To import one project only, copy its folder into an empty folder first.

### Settings

Set these as environment variables, for example `XTRON_COMPACT_AT=150000 xtron`.

| Variable | Default | Meaning |
|---|---|---|
| `XTRON_COMPACT_AT` | `200000` | Shorten chats past this many tokens. At least 50000, or `0` to leave it to Pi |
| `XTRON_NO_LEARN` | off | `1` stops automatic learning after a session |
| `XTRON_MONTH_USD` | `5` | Monthly spending limit for the learner, checked before each call. It also stops at 30 calls |
| `XTRON_OFF` | off | `1` runs plain Pi |
| `XTRON_HOME` | `~/.harness` | Where data is kept |

### How a trial works

- **Start:** a struggle must show up in at least 2 sessions and 5% of them, and cost 800 or more tokens each time. At most 3 trials run at once.
- **Balance:** each new session gets the fix on or off, keeping the two sides even.
- **Keep:** after at least 5 sessions each way that faced the struggle, if it cost at least 20% less and that is unlikely to be luck.
- **Drop:** if clearly worse after 3 each way, or still unclear after 10 each way.
- **New model:** kept fixes go back on trial.

### Your data

Everything is stored on your machine, outside your repos:

| Path | Contents |
|---|---|
| `~/.harness/repos/<repo>/` | Fixes and their history |
| `~/.harness/logs/<repo>/` | Session records and the activity log |
| `~/.harness/backups/` | Uncommitted work, saved before a learned script changes files |

- **What is sent:** the learner sends short samples of your commands, output and messages to the model you use. Things that look like secrets are removed first, but only by pattern, so some can slip through. Set `XTRON_NO_LEARN=1` to stop automatic learning.
- **No approval step:** a proposed fix goes on trial by itself. Check `xtron status` to see what is running.
- **Pi runs as you:** only learned scripts are sandboxed, not the agent.

## Results so far

This is the first round of the experiment. One person used Xtron for 16 sessions on one large TypeScript repo in December 2026, with Claude Opus 5.5. Total cost: $84.16.

**Shortening at 200k helped, by estimate.** Only one session ran with it:

| | Cost |
|---|---|
| Actual, shortened 4 times | $20.86 |
| Estimate without shortening | about $44 |
| **Saving** | **about 53%** |

**The learner hasn't proven a fix yet.** It proposed 4 fixes, all to trim long command output:

| Fix | Sessions counted, on / off | Outcome |
|---|---|---|
| `sed` | 5 / 5 | Looked worse, dropped by hand |
| `cat` | 4 / 6 | Looked better, but could easily be luck |
| `git show` | 1 / 1 | Too little data, dropped by hand |
| `grep` | 0 / 0 | Proposed at the very end, never tried |

**Most of the money goes on re-reading long chats.** Cache reads were 48% of the cost, output 25% and cache writes 25%. Trimming saved about 65k tokens in total, next to 200 million tokens of cache reads.

### Limits of these results

- One user, one repo, one model, 16 sessions. Two of them made up 63% of the cost.
- The saving comes from replaying token counts, not from doing the same work twice. It assumes the agent would have taken the same steps.
- Quality was not measured. After one shortening, the agent built something that didn't match an earlier prototype. Lost context is a likely cause, but not a proven one.
- Xtron was never compared head to head with plain Pi, so there is no claim that it is better.

### Try the estimate on your own sessions

[`scripts/replay.py`](scripts/replay.py) works out what your recorded Pi sessions would have cost at different limits. It is free, calls no model, and uses Opus 5.5 prices. It needs Python 3.

```bash
python3 scripts/replay.py ~/.pi/agent/sessions/*/*.jsonl
```

## Development

```bash
npm test
```

There are 16 tests and they need no API key. The sandbox test needs macOS.

| Path | What it is |
|---|---|
| `src/` | The extension, the learner, trials and the sandbox |
| `bin/xtron` | The launcher |
| `scripts/replay.py` | The cost estimate |
| `docs/` | Working notes: how Pi works, the design, the evaluation plan |
| `research/` | Background research on self-improving agents |
| `eval/`, `archive/` | Test tasks taken from the public [rowboat](https://github.com/rowboatlabs/rowboat) repo |

## License

[MIT](LICENSE). The test in `archive/easy-bugs/hidden-tests/` is adapted from rowboat (Apache 2.0).
