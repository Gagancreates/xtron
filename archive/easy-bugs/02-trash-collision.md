# Deleting two files with the same name at once can lose one

**Package:** `apps/x/packages/core`

## What happens

Deletes move items to the workspace `.trash` folder. If two items with the same name are deleted at the same moment, one can overwrite the other. Items can be deleted through the workspace API and through the filesystem API, and the two can collide with each other.

## What should happen

- Both items survive in the trash, whichever API deleted them, even with the same name and timestamp.
- Two simultaneous deletes must not wait on each other.
- The filesystem API still returns where the item went (`trashed`), and a deleted folder keeps its contents.
- If the move fails, the original stays in place, the original error is thrown, and nothing is left behind in `.trash`.
