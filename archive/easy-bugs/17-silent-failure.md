# A turn that dies silently is reported as finished

**Package:** `apps/harbor/packages/server`

## What happens

For agents hosted on Maritime, if a turn's command stops with a non-zero exit code before writing anything, the thread gets "Finished on Maritime." instead of a failure.

## What should happen

- The turn ends as failed, with no answer, for Hermes, Codex and Claude Code.
- This holds when stderr is missing, empty or only whitespace.
- With nothing else to report, the error names the program and the code, like this: `Hermes did not run: its command stopped with exit code 1 and wrote nothing`.
- If stderr has text, that text is still the error.
