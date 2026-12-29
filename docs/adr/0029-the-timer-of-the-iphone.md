# 0029. On an iPhone a timer can be the phone's own

- **Status:** accepted, 2026-12-29
- **Criteria:** C6

## Context

The timer of an iPhone shows the time left on the Lock Screen and in the Dynamic Island, and rings until somebody stops
it. A web app cannot start it, nor show anything like it. [0024](0024-home-assistant-shows-the-timers.md) leaves the
countdown to the app of Home Assistant: on a real iPhone, with iOS 27, the notifications of a timer arrive and the
countdown never shows, not even with the samples of that app.
[It happens to others too](https://github.com/home-assistant/iOS/issues/5459).

## Options

1. **A native app of our own,** with a countdown of its own. What [0024](0024-home-assistant-shows-the-timers.md) says
   of it still holds: everything to be written again, an account to pay every year, releases to be installed by hand.
2. **A shortcut that starts by itself** when the notification of Home Assistant arrives, as iOS 27 allows. There is
   nothing to press. But on a real iPhone, in three trials, the timer never started, and nothing said why. A
   notification of our own cannot take its place: the iPhone asks which app has to send it, and in the iOS Simulator the
   list has no web app.
3. **A shortcut that the page opens,** with the seconds in the link. It starts from a press, and when something is wrong
   the iPhone says so on the screen. But Shortcuts comes to the front, and the person has to go back to the app.

## Decision

Option 3, as a setting of the device ([0025](0025-the-settings.md)), off until somebody turns it on.
[The guide](../iphone-timer.md) says how to make the shortcut.

- **The press that starts a timer opens the shortcut too,** with `shortcuts://run-shortcut`, its name, and a phrase that
  has the seconds in it.
- **One of the two rings, never both.** The page goes on showing the countdown, stays silent when it is over, and sets
  no alarm on the server: neither the notification of [0022](0022-timers-and-alarms.md) nor Home Assistant hears of that
  timer.
- **After a pause or one more minute the timer is the app's again.** The link can start a timer and nothing else, so
  from then on it is the app that rings.

## Consequences

- At every start the person goes back to the app by hand, with the arrow at the top or sliding to the right along the
  bottom edge of the screen: a shortcut cannot open a web app from the Home Screen.
- The page does not know whether the iPhone has started its timer, and when it has not nothing rings. The settings have
  a trial of fifteen seconds for this.
- A timer that is paused, made longer or stopped in the app has to be stopped in the iPhone too.
- Whoever leaves the setting off has the timers of [0022](0022-timers-and-alarms.md) and
  [0024](0024-home-assistant-shows-the-timers.md), as before.
- Checked by the specs, and by hand on 2026-12-29: in the iOS Simulator, with iOS 27.3 and the app on the Home Screen,
  where a request to a server took the place of the timer, and on a real iPhone, with iOS 27, where the timer started.
