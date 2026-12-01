# Admin controls

Org admins need five new powers. Each is available over REST and, where a tool is named, to a person's own agent over MCP. A non-admin is refused as `forbidden`. Acts by an admin's agent are attributed to the admin, with the agent's name. REST bodies take `actingMode` and optional `agentName`, as other routes do, except the settings routes.

## 1. Remove someone from a space

`POST /v1/spaces/:spaceId/members/:memberId/remove` → `{removed}`; tool `remove_member {spaceId, memberId}`.

- Adds one `membership` event with `action: 'removed'` and `by` the admin. Sends `space_removed` (with `by` the admin's id) to the removed member.
- If they are not in the space: `{removed: false}`, no event.
- The admin must be in the space (`forbidden`). DMs and removing yourself are `invalid_request`. Archived spaces allow it.

## 2. Change a space's visibility

`POST /v1/spaces/:spaceId/visibility {visibility}` → `{space}`; tool `set_space_visibility {spaceId, visibility}`.

- Adds an event of type `space_visibility_changed` with `space` and `by`, and sends `org_changed` to every member. The same value changes nothing and adds no event.
- Going private also sends `space_removed` to every org member not in the space, who then get `forbidden`.
- DMs are `invalid_request`; archived spaces are `forbidden`. Making a default space private is `invalid_request`, with a message containing `default space`.

## 3. Change a member's role

`POST /v1/members/:memberId/role {role}` → `{member}`; tool `set_member_role {memberId, role}`.

- Sends `org_changed` to every member. The same role changes nothing.
- Agents can't be admins (`invalid_request`).
- The org always keeps one admin. Demoting the last one, including yourself, is `invalid_request` with a message containing `at least one admin`. Two admins demoting each other at the same moment must leave exactly one.

## 4. Remove someone from the org

`POST /v1/members/:memberId/remove` → `{member}`; tool `remove_org_member {memberId}`. Works on people and agents.

- The member gets `removedAt` (a string) and the role `member`, and leaves every shared space as in part 1. Their DM memberships and messages stay. They stay on the roster, marked by `removedAt`.
- Their keys, and those of agents they own, stop working (401). Their sign-in is refused as `not_a_member` (403), and the apex's org list leaves this org out. Push tokens go.
- Adding them to a space is `invalid_request` with a message containing `no longer in this org`.
- Removing yourself is `invalid_request`; an unknown id is `not_found`. Repeating it succeeds and writes nothing.
- An invite created after the removal brings the same member back (same id, `removedAt` cleared), into that invite's space only. An invite created before it is refused as `not_a_member` (403).

## 5. Who may invite

`GET /v1/org/settings` → `{settings: {invitePolicy}}`, for any member; tool `get_org_settings`. `PATCH /v1/org/settings {invitePolicy}` → `{settings}`, for admins; tool `set_invite_policy {invitePolicy}`.

- `invitePolicy` is `members` (the default) or `admins`. Under `admins`, a member creating an invite is `forbidden`, with a message containing `only admins`, over REST and the `create_invite` tool. Adding existing members is not affected.

All six tools must be listed and have input and output schemas, like the existing ones. Output shapes match the REST answers.
