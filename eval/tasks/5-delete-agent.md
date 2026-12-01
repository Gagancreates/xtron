# Delete any agent you made

Only agents hosted by Harbor (managed on Maritime) can be deleted today. A local or connected agent stays on its owner's list for good.

- `DELETE /v1/agents/:agentId` → `{agent, hosting?}`. The protocol's route is named `deleteAgent`.
- It works for any agent, whatever runs it. The agent is retired as deleting a managed agent does now: `deactivatedAt` is set, its keys stop working (401) and are revoked, it leaves every shared space and the contacts list, and its connector and alert hook stop. It stays on its owner's agent list, marked by `deactivatedAt`.
- For a managed agent its hosting goes too and is returned as `hosting`. For others, `hosting` is absent.
- Only the owner may delete it: anyone else, including the agent itself, gets `forbidden`. An unknown id is `not_found`. Deleting it again succeeds.

## Also: say why a Claude Code turn failed

A failed Claude Code result (`is_error: true`, with no `errors`) is reported as "Claude Code stopped with an error", although its `result` text gives the reason, such as `API Error: 401 invalid x-api-key`. Report that text as the failure. For turns on Maritime, do not also post it as the agent's answer.
