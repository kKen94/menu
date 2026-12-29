# The iPhone's own timer

A web app cannot start the timer of an iPhone, the one that shows the time left on the Lock Screen and in the Dynamic
Island. A shortcut can, and a web app can open a shortcut. With the setting of this page on, a timer started in the app
starts on the iPhone too, and it is the iPhone that rings. Why it works this way is in
[ADR 0029](adr/0029-the-timer-of-the-iphone.md).

## 1. The shortcut

In the Shortcuts app create a shortcut with these actions, in this order:

1. **Match Text:** `[0-9]+` in the Shortcut Input.
2. **Get Numbers from Input:** the input is the matches of the first action.
3. **Start Timer:** the duration is the numbers of the second one, in seconds.
4. **Nothing:** without it the iPhone can ask whether to hand over the result.

Its name has to be `Timer di Menu`, written exactly so: the app opens it by name, and gives it a phrase such as
`Timer di Menu: 480 secondi`.

## 2. The setting

It belongs to the device: every iPhone has its own.

- **Open the app from the Home Screen,** go to Impostazioni and turn on «Timer dell’iPhone».
- **Press «Provalo: 15 secondi».** Shortcuts opens, and the timer of the iPhone starts. The first time the iPhone can
  ask for a permission: allow it.
- **Go back with the arrow at the top left,** or sliding to the right along the bottom edge of the screen. The app is
  where it was.
- **Shortcuts comes to the front at every start.** It is how an iPhone runs a shortcut that a web app opens, and nothing
  brings the app back by itself.

## What the iPhone does not know

- **The app goes on showing the countdown,** beside the steps of the recipe. For these timers it does not ring, and
  neither do its notifications nor [Home Assistant](home-assistant.md).
- **After a pause or one more minute the app rings by itself,** as for any other timer. The one of the iPhone goes on as
  it was: stop it there.
- **A timer stopped in the app** goes on in the iPhone too, until it is stopped there.

## When something is missing

- **The iPhone says that it cannot find the shortcut:** its name is not `Timer di Menu`.
- **The iPhone's timer has another duration:** the first two actions are not the ones above, or are in another order.
- **The setting says «Si accende dall’iPhone»:** this device has no way to start that timer.
