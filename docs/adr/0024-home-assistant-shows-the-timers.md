# 0024. Home Assistant shows the timers, and rings for them

- **Status:** accepted, 2026-12-27; a timer that the iPhone rings for does not come here, since
  [0029](0029-the-timer-of-the-iphone.md)
- **Criteria:** C3, C4

## Context

With the phone locked a timer says one thing only: that it has ended ([0022](0022-timers-and-alarms.md)). The
notification sounds once, not in silent mode, and nothing shows the time left. A web app has no way to more: the
countdowns that an iPhone shows on the Lock Screen and in the Dynamic Island, the Live Activities, belong to native
apps, and so do the alerts that sound in silent mode.

The app of Home Assistant has both
([Live Activities](https://companion.home-assistant.io/docs/notifications/live-activities/),
[critical alerts](https://companion.home-assistant.io/docs/notifications/critical-notifications/)), and whoever has Home
Assistant at home already has it on the phone. But a Home Assistant that is off, restarting or set up wrong must not
take a timer with it.

## Options

1. **A native app of our own.** It would have a Live Activity of its own, and everything else to be written again, an
   account with Apple to pay every year, and its releases to be installed by hand.
2. **The api calls the services of Home Assistant,** with a token. It would know at once whether a notification has
   left. But a token of Home Assistant opens everything it can do, and the api would have to know the phones of the
   house.
3. **The api tells an automation what happens to the timers,** through a webhook. Whoever has the address can start that
   automation and nothing else, and what to do with a timer is written there. But a webhook of Home Assistant
   [answers the same](https://github.com/home-assistant/core/blob/2026.12.3/homeassistant/components/webhook/__init__.py)
   whether somebody listens or not.
4. **The same through MQTT.** One more connection to keep, with a password of its own, and here too nothing says that
   somebody listened.

## Decision

Option 3, with a receipt.

- **The api says what has happened:** a timer has started, has ended, was cancelled. The automation decides what to do;
  [the guide](../home-assistant.md) has one that shows the countdown and rings.
- **Home Assistant has done it only when it says so.** Every event carries a receipt, which the automation sends back as
  its last step, to `POST /api/home/receipts`. The api waits for it for five seconds, and takes no account of the answer
  of the webhook.
- **The timer does not wait for Home Assistant.** It runs in the page, and its alarm is in the database, before anybody
  hears of it. When it ends without a receipt the notification of [0022](0022-timers-and-alarms.md) goes out; with a
  receipt it does not, so the phone rings once.
- **The page says who rings.** Under the timers a line says when Home Assistant has not answered, and in the settings
  ([0025](0025-the-settings.md)) a timer of fifteen seconds shows what the phone does.
- **The address is given in the settings of the app,** and is kept only once a receipt has come back from there. It is a
  password: the api never gives it back, nor writes it in its log. Nothing changes on the server, neither its files nor
  its secrets.
- **The api writes to the address of a webhook, and to nothing else:** a path under `/api/webhook/`, no user nor
  password in it, no redirect followed. When it does not work the page hears one thing only, whatever the reason.

## Consequences

- With a Home Assistant that is silent the notification arrives five seconds late.
- A receipt that is lost after the ring makes the phone ring twice: better than not at all.
- A receipt says that Home Assistant has done its part, not that the phone has heard it.
- Home Assistant has to reach the api inside the network, without the login: the login is on the public address.
- A copy of the database holds the address of the webhook: whoever restores it has Home Assistant connected again.
- Nothing in this repository knows a house: the phones, the sounds and the lights are in its Home Assistant.
- Checked by the specs, with a stand-in that answers as Home Assistant does; and by hand on 2026-12-27 in Chrome, with
  the stand-in connected, silent, and at the end of a timer. Then with a real Home Assistant and a real iPhone: the
  notifications arrive, the countdown does not show ([0029](0029-the-timer-of-the-iphone.md)).
