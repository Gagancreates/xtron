# A request is sent twice during startup

**Package:** `apps/harbor/packages/server`

## What happens

When the Replicas connector starts, it lists its open requests to settle any left by an earlier run. A new request can arrive live while that list is still loading. By the time the list returns, that request is already being worked on, so the connector takes it for an old one and sends it again.

## What should happen

- A request taken on by this run is sent only once, however slow the startup list is.
- Live requests are still taken on while the list is loading.
- Requests left over from an earlier run are still settled after a restart.
