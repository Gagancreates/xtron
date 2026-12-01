# Archived todos come back in the wrong order

**Package:** `apps/x/packages/core`

## What happens

Listing archived todos (`listArchived`) covers the current and previous month. The previous month's items come before the current month's, so a small limit returns old items.

## What should happen

- Newest first overall: all of the current month, newest to oldest, then the previous month, newest to oldest.
- The limit keeps the newest items.
- It works in January too, when the previous month is in the previous year.
- Each returned entry still points to its own place in its file (`blockIndex`).
