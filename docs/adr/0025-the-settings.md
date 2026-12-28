# 0025. The settings: a device keeps its own, the server the ones of all

- **Status:** accepted, 2026-12-27
- **Criteria:** C5

## Context

Whoever cooks reads a recipe with wet hands, and a phone that locks itself has to be unlocked every few minutes. A
browser can keep the screen on ([Screen Wake Lock](https://www.w3.org/TR/screen-wake-lock/)), at the cost of the
battery, and not everybody wants it. Home Assistant needs a place where its address is given
([0024](0024-home-assistant-shows-the-timers.md)).

## Options

1. **The screen always on in a recipe.** Nothing to choose, and nobody has been asked.
2. **A switch in the page of the recipe.** At hand, and one more control where there is the least room, for something
   that is chosen once.
3. **A page for the settings.**

## Decision

Option 3: `/impostazioni`, which opens from the header of every page. The theme stays in the header, one press away.

- **What belongs to a device stays in its browser:** the screen, as the theme and the timers already do. What is the
  same for all is on the server: Home Assistant.
- **The screen goes off by itself until the person says otherwise.** Then it stays on while a recipe is open and in
  front, and nowhere else.
- **The hold on the screen is asked for more than once.** The browser lets go of it when the app is no longer in front,
  and Safari does not give it before a press: the app asks again when it comes back, and with every press until it has
  it.

## Consequences

- A setting of the device is chosen on each one, and goes away with the data of the browser.
- A browser can refuse, as a phone with a low battery does. Nothing says so: the next press asks again.
- Checked by the specs, and by hand on 2026-12-27 in Chrome. A real iPhone is still to be tried.
