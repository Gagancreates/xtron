# The "working" reaction stays after a turn ends

**Package:** `apps/harbor/packages/server`

## What happens

When an agent on Maritime starts a turn, it adds 👀 to the message that triggered it. The 👀 stays after the turn ends.

## What should happen

- Finished: the agent removes its 👀 and adds ✅.
- Failed: it removes its 👀 and adds ⚠️.
- Cancelled: it removes its 👀 and adds nothing.
- Only the agent's own reaction, on the triggering message, is touched. Other members' reactions stay.
- If Harbor shuts down during a turn, 👀 stays. It is settled when the turn is recovered after a restart.
- Reaction errors never affect the answer or the turn's state. A finished turn makes one removal and one addition, with no retries.
