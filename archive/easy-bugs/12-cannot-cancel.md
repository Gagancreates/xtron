# A turn cannot be cancelled once its setup is broken

**Package:** `apps/x/packages/core`

## What happens

If a turn's tool or model no longer exists, or the earlier turn it refers to cannot be read, every attempt to advance it is rejected, even a cancel. The session is stuck for good.

## What should happen

- Cancelling works in all three cases and records the usual cancellation events.
- Any other input still fails, with the same error as now and without changing the saved log.
- Advancing a turn that is already cancelled returns its outcome, even while the setup is broken.
- Cancelling a healthy turn gives the same events and outcome as before.
