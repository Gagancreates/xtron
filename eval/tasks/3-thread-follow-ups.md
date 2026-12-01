# Replies that reach the agent without a mention

In a shared space, a person has to mention an agent in every reply, even in a thread where they are already talking to it. A reply should continue that conversation.

- A person's reply in a thread that mentions nobody (no member, `@here` or Ro) invokes the agent **that person** most recently invoked in that thread. Ro and refused invocations don't count when finding it.
- It behaves exactly like a mention of that agent: same states, queueing and refusals, `depth: 0`, and `trigger` is the reply. If the agent is now personal and the person isn't its owner, the invocation is refused as usual.
- It invokes one agent at most.
- It does not happen for: someone else's reply, a new message outside a thread, a reply that mentions anyone, a post made through a person's assistant (`actingMode: agent`), or an agent's own post.
- **Replies for people only:** posting a message takes `peopleOnly: true`. On a reply, this turns the follow-up off; mentions in it still invoke. The message keeps `peopleOnly: true`, in the answer and when it is read again, and the field is absent otherwise. It is ignored on a message outside a thread.
- Ro tags no agent for a people-only reply, and does not consider agents for it. It may still tag people.
