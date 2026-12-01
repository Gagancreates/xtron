# Signed reasoning is not sent back

**Package:** `apps/x/packages/core`

## What happens

With some providers (OpenRouter is one), the complete signed reasoning arrives in `providerMetadata` on the `finish-step` event. The turns model registry does not keep it on the assistant message, so the next request sends back unsigned reasoning and is rejected.

## What should happen

- The completed assistant message carries the `finish-step` data as its own `providerOptions`, unchanged.
- If there is none, the message has no `providerOptions`.
- Messages that already have `providerOptions` still pass them on when encoded.
