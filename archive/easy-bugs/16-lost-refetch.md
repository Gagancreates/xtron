# A refresh requested during a fetch is lost

**Package:** `apps/x/packages/shared`

## What happens

`followTurn` has a `refetch` method, used after a reconnect. If it is called while a snapshot is already being fetched, the call is ignored. That snapshot may be out of date, so the view can stay wrong.

## What should happen

- Calls during a fetch lead to exactly one new fetch, started as soon as the current one ends, whether it succeeds or fails. Several calls count as one.
- The outdated result or failure is not published or reported. Events that arrive meanwhile are kept and applied to the fresh snapshot.
- This also holds when `refetch` is called during that new fetch.
- After `stop`, nothing is fetched or published.
- Without `refetch`, behaviour is unchanged: buffered events that fit are applied, a gap causes one new fetch, and a failure is reported once retries run out.
