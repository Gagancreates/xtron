# Links disappear from todo notes

**Package:** `apps/x/packages/core`

## What happens

In the todo file, a note under an item can be a question (`→ needs you: …`) or an error (`→ failed: …`). If one contains a markdown link, reading the file and saving it again drops the link.

## What should happen

- Links in question and error notes survive a read and save, with the same kind, text and links.
- Saving a second time changes nothing.
