# The 5 eval tasks

Real features from past Rowboat sessions. The agent sees **only** the shared instructions, one task file and the code from before that change. It never sees this repo, the real change or the hidden tests. Grading: `docs/03-eval-tasks.md`.

## Shared instructions (given with every task)

> Build the change described below in Harbor: `apps/harbor/packages/protocol` and `apps/harbor/packages/server`. Leave the apps in `apps/x` alone. Follow the existing patterns in the code and in `apps/harbor/CONTRACT.md` and `SPEC.md`. Use the exact route, tool, field and event names given. Everything else that works today must keep working. Use the existing error codes: `forbidden` answers 403, `invalid_request` 400, `not_found` 404. You may run and add tests. There is no internet access. Stop when it is done.
