# The timers on the phone, through Home Assistant

A web app can only send a notification when a timer ends. The app of [Home Assistant](https://www.home-assistant.io/)
can do more: on an iPhone it shows the countdown on the Lock Screen and in the Dynamic Island, and it rings in silent
mode too. Here an automation of Home Assistant does both for the timers of this app. Why it works this way is in
[ADR 0024](adr/0024-home-assistant-shows-the-timers.md).

Nothing depends on it. A timer runs in the app first, and when Home Assistant does not answer in five seconds the app
rings with its own notification. An iPhone can also show and ring [its own timer](iphone-timer.md), without Home
Assistant.

## What you need

- **Home Assistant and the api in the same network,** each able to reach the other. Home Assistant calls the api at the
  address and port its container publishes: the public address asks for the login.
- **The Home Assistant app on the phone.** What the phone needs for the countdown is in
  [its documentation](https://companion.home-assistant.io/docs/notifications/live-activities/).

## 1. The receipt

A webhook of Home Assistant answers the same whether an automation listens to it or not, so the automation has to say
that it has done its part. It says it with a
[RESTful command](https://www.home-assistant.io/integrations/rest_command/), in `configuration.yaml`, with the address
of your api in place of the one below:

```yaml
rest_command:
  menu_receipt:
    url: http://192.0.2.20:3000/api/home/receipts
    method: post
    content_type: application/json
    payload: '{"receipt": "{{ receipt }}"}'
    timeout: 5
```

The first time, Home Assistant has to be restarted.

## 2. The automation

The id of the webhook is its password: whoever knows it can start the automation. This makes one that nobody can guess:

```bash
openssl rand -hex 16
```

In Home Assistant create an empty automation, choose to edit it in YAML, and put this in it, with your id, and with the
name of your phone in place of `mobile_app_phone`:

```yaml
alias: Menu timers
description: Shows the timers of menu on the phone, and rings when they end.
mode: queued
triggers:
  - trigger: webhook
    webhook_id: the-id-made-above
    allowed_methods: [POST]
    local_only: true
actions:
  - if: "{{ trigger.json.event == 'timer_started' }}"
    then:
      - action: notify.mobile_app_phone
        data:
          title: "{{ trigger.json.title }}"
          message: "{{ trigger.json.body }}"
          data:
            tag: "menu-{{ trigger.json.id }}"
            live_update: true
            chronometer: true
            when: "{{ trigger.json.endsAt }}"
            timer_start: "{{ trigger.json.startedAt }}"
            notification_icon: mdi:pot-steam
  - if: "{{ trigger.json.event == 'timer_ended' }}"
    then:
      - action: notify.mobile_app_phone
        data:
          title: "{{ trigger.json.title }}"
          message: "{{ trigger.json.body }}"
          data:
            push:
              sound:
                name: default
                critical: 1
                volume: 1
  - if: "{{ trigger.json.event in ['timer_ended', 'timer_cancelled'] }}"
    then:
      - action: notify.mobile_app_phone
        continue_on_error: true
        data:
          message: clear_notification
          data:
            tag: "menu-{{ trigger.json.id }}"
  - action: rest_command.menu_receipt
    data:
      receipt: "{{ trigger.json.receipt }}"
```

The receipt is the last step on purpose: when one before it fails it does not leave, and the app rings by itself.

## 3. The address

In the app open Impostazioni, and under Home Assistant paste the address of the webhook:

```text
http://192.0.2.10:8123/api/webhook/the-id-made-above
```

It takes the address Home Assistant has in the network, in numbers: the api does not find `homeassistant.local` from its
container. The app keeps it only when Home Assistant answers from there, and never shows it again.

## 4. The phone

- **In the settings of an iPhone,** under Home Assistant, allow the notifications, the critical alerts and the Live
  Activities.
- **In this app,** under Impostazioni, allow its notifications too: they are the ones that ring when Home Assistant does
  not answer.
- **Then press «Fai partire la prova» and lock the phone.** The countdown shows, and fifteen seconds later it rings.

## What the automation hears

| `event`           | When                                                                      | What comes with it                                   |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------- |
| `connected`       | the app is given its address                                              |                                                      |
| `timer_started`   | a timer starts, goes on after a pause, or will end at another time        | `id`, `title`, `body`, `path`, `startedAt`, `endsAt` |
| `timer_ended`     | its time has come                                                         | `id`, `title`, `body`, `path`                        |
| `timer_cancelled` | it was paused or stopped, or it ended long ago, while the api was stopped | `id`                                                 |

Of a timer that [the iPhone rings for](iphone-timer.md) the automation hears nothing. Every event has its `receipt`. The
two moments are in seconds since 1970, and `path` is the page of the app that the timer is about.

An automation can do more with them, such as turning on a light when a timer ends, or saying it on a speaker. A step the
timer can do without takes `continue_on_error: true`, and comes after the one that rings.

## When something is missing

- **«Da questo indirizzo non mi risponde nessuno»:** the traces of the automation say whether it has started. If it has
  not, look at the address; if it has, at the receipt, which the log of Home Assistant says why it did not send.
- **It rings, and there is no countdown:** the Live Activities are not allowed on the phone. On iOS 27 it can be missing
  even when they are, with the samples of the app of Home Assistant too
  ([issue 5459](https://github.com/home-assistant/iOS/issues/5459)): [the iPhone's own timer](iphone-timer.md) does
  without them.
- **The app says that Home Assistant does not answer:** the log of the api says which event had no receipt.
