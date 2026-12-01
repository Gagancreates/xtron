# Personal agents

Today anyone who shares a space with an agent may use it. An owner should be able to add an agent as **personal**: only they can use it.

- `POST /v1/agents` takes `personal` (default `false`). A personal agent's `Member` has `personal: true`, in every answer that returns it and in the store. Other members and channel agents have no `personal` field.
- It is chosen at creation. Writing the member again through the store never changes it, in either direction.
- Everyone still sees it on the roster, and can read its replies.
- **Adding it to a space:** only its owner may, over REST and the `add_members` tool. Anyone else gets `forbidden`, with a message containing `only its owner can add it`, and nobody is added.
- **Opening a DM with it:** only its owner may. Anyone else gets `forbidden`, with a message containing `only its owner can message it`.
- **Asking it something:** only its owner may, including through their own Rowboat (`actingMode: agent`). A mention by anyone else, or by another agent, creates an invocation with `state: refused` and `refusal.reason: not_permitted`, with a message containing `only its owner can ask it`. Nothing is delivered to the agent.
- **Ro (Jev)** never considers a personal agent as someone to tag, even when its owner names it.
- Agents that are not personal behave exactly as before.
