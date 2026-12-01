# Stop does not stop everything

**Package:** `apps/x/packages/core`

## What happens

One turn can have several runs live at once, for example one running while another, carrying a tool result, waits its turn. `stopTurn` then stops only one of them. If one run has already ended, a later stop can also miss the one still going. Stop can also report an error when the turn finished at the same moment.

## What should happen

- `stopTurn` aborts every live run of the turn and waits for them, without also sending a cancel input.
- One run ending must not stop another from being stoppable.
- If the cancel input is refused because the turn has already finished, stop succeeds quietly.
- If it is refused and the turn has not finished, the error still comes through.
