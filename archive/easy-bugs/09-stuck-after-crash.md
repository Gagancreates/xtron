# After a crash, new messages wait forever

**Package:** `apps/x/packages/core`

## What happens

If the app quits or crashes during a turn, that turn's saved log never gets an ending. After a restart, `sendOrQueueMessage` queues every new message behind it, although nothing is running it, so they are never handled.

## What should happen

- If the latest turn is idle in its log and this process is not running it, cancel it with the normal cancel input, with a reason that contains the word `interrupted`. Then start the new message as a new turn that follows on from it, and leave nothing queued.
- A turn that is really running still makes new messages queue.
- A turn waiting on a permission or an async tool also still makes them queue, and is not cancelled.
