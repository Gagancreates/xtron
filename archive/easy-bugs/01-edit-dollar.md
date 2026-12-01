# Editing a file garbles some replacement text

**Package:** `apps/x/packages/core`

## What happens

When the text-edit tool (`editText`) inserts replacement text containing `$`, such as a price, shell code or `$&`, the file ends up with different text.

## What should happen

- The replacement text is written exactly as given.
- This holds for a single replacement and for `replaceAll`.
