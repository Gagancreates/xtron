# Frontmatter at the very end of a file is not recognised

**Package:** `apps/x/packages/core`

## What happens

If a note ends right after its closing `---`, with no newline after it, `splitFrontmatter` returns no frontmatter.

## What should happen

- The frontmatter is read and the body is empty, for both `\n` and `\r\n` files.
- When there is a newline after the closing `---`, the body keeps its whitespace exactly as before.
- A line that only starts with `---`, such as `---suffix`, is not a closing line.
