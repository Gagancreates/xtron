# A failed save is recorded as the tool failing

**Package:** `apps/x/packages/core`

## What happens

A tool runs successfully, but saving its result to the turn log fails (for example, the disk is full). The log then says the tool itself failed, so the model may run it again and repeat its side effect, such as sending an email twice.

## What should happen

- If saving a successful result fails, the run fails with that storage error, and no tool result is recorded for it.
- Other tools' saved results in the same batch are unaffected.
- When the turn is resumed, the existing recovery marks the tool's outcome as unknown. The tool is not run again.
- A tool that returns an invalid result is still recorded as a tool error.
