# The web app cannot change settings

**Package:** `apps/harbor/packages/server`

## What happens

From an allowed web origin, the browser blocks PATCH requests to Harbor, so the web app cannot turn Ro on or off at `/v1/org/settings`.

## What should happen

- A preflight for PATCH from an allowed origin succeeds and lists PATCH as allowed.
- PATCH requests from that origin then work and the change is saved.
