---
title: "ntfy"
description: "Send push notifications with ntfy, from ntfy.sh or your own server."
website: "https://ntfy.sh"
sidebar:
  order: 4
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Send push notifications to your phone with [ntfy.sh](https://ntfy.sh) or a
[self-hosted server](https://docs.ntfy.sh/install/):

```toml
[[destinations]]
name = "phone"
[destinations.ntfy]
url = "https://ntfy.example.com"           # defaults to https://ntfy.sh
topic = "alerts"
token = { env = "ALERTFOLD_NTFY_TOKEN" }   # if the server requires authentication
topics.security = "alerts-security"        # optional, overrides the topic by nature
```

:::caution
Topics on ntfy.sh are public. Anyone who knows the name can read your alerts, so choose
one that is hard to guess, or reserve it.
:::

The free tier of ntfy.sh allows 250 messages a day, and every update to an alert counts
as a message.

**iPhone:** set `updates = false`. The iOS app can't update a notification and shows a new
one for every change. With updates disabled, you get a notification when an alert opens,
when its severity changes and when it is resolved. Updating notifications on Android and
the web requires ntfy server 2.16 or later.

Critical alerts are sent with the highest priority and warnings with the default one.
Everything else, including updates and resolutions, is silent.

If `url` is set in `[web]`, tapping a notification opens the alert, where you can
acknowledge or silence it. Up to three of the alert's links are shown as buttons.
