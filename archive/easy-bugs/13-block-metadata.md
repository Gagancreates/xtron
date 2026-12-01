# Provider data on reasoning, text and tool calls is lost

**Package:** `apps/x/packages/core`

## What happens

While streaming a reply, providers attach data (`providerMetadata`) to the events of a block, such as a signature on a reasoning block. The turns model registry drops it, so later requests that must send it back are rejected.

## What should happen

- Data from any start, delta or end event of a reasoning or text block is kept on that block's part as `providerOptions`, exactly as given. A delta with empty text counts too.
- If several events of one block carry data, merge them per provider, with later fields winning.
- Data on a tool call is kept on the tool-call part the same way.
- Every start event begins a new part, so separate blocks stay separate.
- A part with no data has no `providerOptions`, and a block with no text and no data is left out.
- A reasoning block with data but no text is kept, with empty text.
