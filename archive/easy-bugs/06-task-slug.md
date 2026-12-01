# A background task name can reach outside its folder

**Package:** `apps/x/packages/core`

## What happens

Background tasks are found by a slug. A slug such as `../private` lets task operations read, change or delete files outside the background tasks folder.

## What should happen

- A slug must name one direct child of the folder. Reject empty, `.`, `..`, and anything containing `/`, `\` or a null character.
- Rejection is an error with the message `Invalid task slug`, from every operation that takes a slug, including fetching a task and the exported path helpers.
- Normal slugs, and the numbered ones created for duplicate names, keep working.
