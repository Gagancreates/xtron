# Switch an agent between channel and personal

An agent is either personal (only its owner can use it) or a channel agent, and that is fixed when it is added. Its owner should be able to switch it.

- `PUT /v1/agents/:agentId/personal {personal}` → `{agent}`. Either direction, at any time. The same value succeeds and changes nothing. No event is sent.
- Only the owner may: anyone else gets `forbidden`, with a message containing `only the agent's owner`, written with the same curly apostrophe (’) the other messages use. An id that is not an agent is `not_found`.
- `agent.personal` is `true` for a personal agent and absent for a channel one, in the answer, on the roster and in the store.
- The new rule applies to what is asked after the switch; work already queued finishes. Once personal, a mention by anyone else is refused as `not_permitted`. Once switched back, anyone in its spaces may ask it again.
- Any other write of the member still never changes the value.
- `POST /v1/agents/managed` also takes `personal` (default `false`), as `POST /v1/agents` does.
