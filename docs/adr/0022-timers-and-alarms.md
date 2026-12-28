# 0022. A timer lives in the page, and the server rings for it

- **Status:** accepted, 2026-12-27; with Home Assistant connected, [0024](0024-home-assistant-shows-the-timers.md)
- **Criteria:** C2, C3

## Context

A timer has to be heard with the app open, and with the phone locked or on another app (C3). Then the page does not run:
on an iPhone only a push notification gets through, to the app installed on the Home Screen, and somebody has to send it
at the right moment. What is known of its sound is in [section 6](../idea-criteria-constraints.md#6-decisions) of the
document: the standard one, once, and not in silent mode.

[0015](0015-timers-last.md) wanted a test on a minimal page before the timers were written.

## Options

1. **Timers in the page alone.** Nothing on the server, but a locked phone stays silent: C3 is not met.
2. **Timers in the page, and an alarm clock on the server.** The page keeps the timers, shows them and plays the sound.
   The server knows only when a notification is to go out, and what it says.
3. **Timers on the server.** Every device would show the same ones, but starting or pausing one would need the network,
   at the stove, and every page would have to follow what the others do.

## Decision

Option 2.

- **A step has one timer,** which starts when its duration is pressed and lasts as long as the recipe says: the least,
  when it gives a range. The browser keeps the timers, as it does with the steps done, and the time left always comes
  from the clock: a page that was asleep, or closed, finds them right.
- **With the app open the page plays the sound,** every two seconds, until somebody stops it or five minutes have gone.
  Where a browser lets a page say what its sounds are for, it says that they are what the person wants to hear: silent
  mode should then not take them away.
- **For the rest there is an alarm:** an id the page makes, the seconds to go, the words of the notification and the
  page it opens. The page tells the server what it does not know yet, one thing at a time, and tries again until it gets
  through. Meanwhile it says that the timer is heard only with the app open.
- **The server keeps the alarms in the database,** so they ring after a restart too. One whose time has gone by
  meanwhile rings at once, for up to an hour; after that, nobody is waiting for it.
- **An alarm rings on every device that asked for the notifications.** There is one book for the whole house: a timer
  started on the computer is heard on the phone.
- **The notifications are plain Web Push,** written with Node's own crypto: encrypted for the device
  ([RFC 8291](https://www.rfc-editor.org/rfc/rfc8291)) and signed with the server's keys
  ([RFC 8292](https://www.rfc-editor.org/rfc/rfc8292)). They are two short helpers, and the first is checked against the
  example in its RFC; the usual library brings four more packages.
- **The server's keys are in the database,** which makes them the first time they are needed. A device takes the
  notifications of one key alone, so the keys and the devices are copied and restored together, and there is no secret
  to create by hand.
- **The server writes only to the push services of the browsers' makers,** and never follows a redirect: the address
  comes from a page, and it must not be a way to have the server call anything else.

## Consequences

- The notification plays the standard sound, once. A phone in silent mode makes none, and a Focus can hold it back.
- The api now makes requests of its own, from `integrations/` alone, which a spec checks. Without a way out to the
  internet everything else still works, and the timers ring in the page.
- A device that no longer wants the notifications is forgotten when its push service says so.
- A copy of the database holds a private key. It is good only for writing to those devices.
- It changes the test of [0015](0015-timers-last.md): the timers themselves are what is tried on an iPhone, locked, in
  silent mode and with the page open. If the notification is not good enough, the alarms go and the timers stay, with
  the page open.
- Checked by the specs, and by hand on 2026-12-27 with a real push service, Mozilla's: the message arrived on time and
  could be read. Apple's, and a real iPhone, are still to be tried.
