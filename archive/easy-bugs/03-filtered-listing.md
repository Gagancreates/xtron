# Filtering a listing by extension hides files in folders

**Package:** `apps/x/packages/core`

## What happens

Listing a workspace folder (`readdir`) recursively with `allowedExtensions: [".md"]` misses `.md` files inside subfolders.

## What should happen

- The extension filter applies to files only. Folders are always listed and, when recursive, entered, whatever their name (including one named like `Archive.txt`).
- This also holds for non-recursive listings, and folder entries still include stats when asked.
- Hidden items follow `includeHidden` as before.
- An empty extension list means no filter.
