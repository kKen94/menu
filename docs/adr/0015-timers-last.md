# 0015. Timers last

- **Status:** accepted, 2026-12-14; the test on a minimal page is superseded by [0022](0022-timers-and-alarms.md)
- **Criteria:** C2, C3

## Context

Timers (C2) and the notification that sounds with the phone locked (C3) go in only if the sound on an iPhone is good
enough. What is known is in [section 6](../idea-criteria-constraints.md#6-decisions) of the document: the notification
plays the standard sound, once, and not in silent mode.

## Decision

Timers are the least important part, so they come last. Before they are written, the test is done: a minimal page,
installed on an iPhone, with a one-minute timer, tried with the phone locked, in silent mode and with the page open. If
the sound is not good enough, timers stay only with the page open, or they are removed.

## Consequences

- The skeleton and the other features do not depend on timers.
- Push notifications will need a VAPID key pair, which is a secret, and a server that keeps track of running timers:
  they will be designed when the time comes, with a new ADR.
- The PWA and Authelia test does not wait for the timers: it is done at the first release
  ([0007](0007-authelia-and-mcp-token.md)).
