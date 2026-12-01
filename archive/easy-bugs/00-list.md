# The 20 eval bugs (proposed 2026-11-30)

Old Rowboat bug fixes used only for the whole-Xtron test (design §5). Xtron and its learner must never read this file or the hidden tests.

## How they were checked

48 small fixes from July to November (after Opus 5.5's June 2026 knowledge cutoff), each run on this Mac with Node 24 and no internet:

- **Reliable:** 5 runs before the fix all failed, with the same tests; 5 runs after all passed.
- **Strong:** each piece of the real fix was undone on its own to see whether the tests notice ("caught"). Pieces that are only types or refactors can't be caught, so a score below full is not always a gap.
- **Fair:** I read a shortlist of fixes and their tests. Dropped if they needed an invented name, exact prompt text, an outside URL or a fixed script.
- **Varied:** at most 2 per feature.
- **Not already answered:** the chosen bugs and reserves were searched for in the 38 backed-up sessions (below).

## The list

| # | Commit | Area | Bug in one line | Caught | Level |
|---|---|---|---|---|---|
| 1 | `0a8591749` | core, files | Editing a file garbles replacement text containing `$` | 1/1 | Easy |
| 2 | `58f74e347` | core, files | Deleting two same-named files at once can lose one | 2/2 | Medium |
| 3 | `26ba098f9` | core, workspace | Filtering a listing by extension hides files inside folders | 2/2 | Easy |
| 4 | `71b196dd2` | core, todo | Links in question and error notes vanish when the file is rewritten | 2/2 | Easy |
| 5 | `0910e72ec` | core, todo | Archived items come back in the wrong order across months | 2/2 | Easy |
| 6 | `683f3fb65` | core, background tasks | A task name like `../private` reaches files outside its folder | 2/3 | Easy |
| 7 | `4b848997a` | core, notes | A note ending right after its frontmatter isn't recognised | 1/1 | Easy |
| 8 | `d19e4f81d` | shared, notes | Frontmatter keys with hyphens are lost | 1/1 | Easy |
| 9 | `9e333af8b` | core, sessions | After a crash, new messages queue forever behind a dead turn | 2/2 | Hard |
| 10 | `e22d3b479` | core, sessions | Stop doesn't stop everything when a turn has two live runs | 5/7 | Hard |
| 11 | `46ad5aa3b` | core, turns | A failed disk write is recorded as the tool's own error | 2/3 | Hard |
| 12 | `49cb64d8b` | core, turns | A turn can't be cancelled once its model or tool is gone | 8/12 | Hard |
| 13 | `091f3e3ac` | core, model bridge | Signatures on reasoning blocks are dropped | 11/12 | Hard |
| 14 | `7ab714337` | core, model bridge | Signed reasoning isn't sent back on the message | 3/4 | Medium |
| 15 | `054f80792` | core, tools | Tool error results are saved as successes | 2/2 | Medium |
| 16 | `e038315c4` | shared, turn follower | A refresh requested during a fetch is lost | 6/6 | Hard |
| 17 | `e824428c7` | Harbor, Maritime | A turn that dies silently is reported as finished | 4/4 | Medium |
| 18 | `8d0e21ed7` | Harbor, Maritime | The "working" reaction stays after the turn ends | 4/4 | Medium |
| 19 | `95639b28c` | Harbor, Replicas | A request is sent twice if it arrives during startup | 3/3 | Hard |
| 20 | `b98b1afe6` | Harbor, web | The browser can't send PATCH requests | 1/1 | Easy |

"Level" is my guess from reading the fix, not measured.

**Reserves:** `434312784`, `1dc042adc`, `88d335c2c`, `b6c4049c8`, `21c93913f`.

## Already answered?

- None of the 20 fixes' new code lines were found in the 38 sessions in meaningful numbers (a text search, so paraphrases would be missed), and no session used the edit tools on the same source file.
- Some sessions contain the commit title or hash (mostly git history): #1, 2, 3, 4, 7, 8, 16, 18, 19, 20. Those sessions must be excluded from learning, or the titles removed.
- `7040fe4d5` was dropped because one session contains its code.

## Bug reports (written 2026-11-30)

- One per bug in `eval/bugs/`, written after reading each fix and its tests. Every name they quote exists in the code before the fix.
- They describe behaviour, but state the details tests require: exact messages (#6, #17), the cancel reason (#9), result shapes (#15), emoji (#18).
- **Test repaired:** #16 required an exact internal timing that a different correct fix might miss. The new version in `eval/hidden-tests/` waits properly; it still fails before the fix (3 of 3 runs) and passes after (5 of 5).
- **Report ties down the design:** #2 rules out a lock (two deletes can't wait on each other) and #19 rules out delaying live requests until startup ends, because the tests would hang on those.
- **Not covered by tests:** #14's original fix also improved error messages; the report leaves that out.

## Still to do

- **Try the reports on a few bugs** to see whether they are clear enough. This uses model budget.

- **Repeat the before and after runs in Docker.**
- **Check the rest of each package's tests** still pass, so a fix that breaks something else isn't counted as solved.
