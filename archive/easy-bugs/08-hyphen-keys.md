# Frontmatter properties with hyphens are lost

**Package:** `apps/x/packages/shared`

## What happens

`parseFrontmatter` drops properties whose name contains a hyphen, such as `created-at: today`. List items below such a property end up in the wrong place.

## What should happen

- Hyphenated names are kept, for single values and lists.
- Names with spaces, underscores or a single character keep working.
