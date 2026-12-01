# Failed tool results are recorded as successes

**Package:** `apps/x/packages/core`

## What happens

Builtin tools report failure by returning an object instead of throwing. The turns tool registry records all of these results with `isError: false`.

## What should happen

- Set `isError: true` for an object with a non-empty string `error`, for `successful: false`, and for `success: false` with a non-empty string `message`.
- The output itself does not change.
- Not errors: a command that only reports a non-zero exit code (`success: false` with output and `exitCode` but no `error` or `message`), an `error` that is empty or null, and strings, arrays and null.
