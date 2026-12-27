---
title: "ntfy"
description: "Notifications on your phone, with ntfy.sh or your own server."
sidebar:
  order: 4
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

Notifications on the phone, with [ntfy.sh](https://ntfy.sh) or
[a server of your own](https://docs.ntfy.sh/install/):

```toml
[[destinations]]
name = "phone"
[destinations.ntfy]
url = "https://ntfy.example.com"      # without it, https://ntfy.sh
topic = "alerts"
token = { env = "ALERTFOLD_NTFY_TOKEN" }   # if the server asks for one
topics.security = "alerts-security"   # another topic for some natures
```

- **On ntfy.sh, whoever knows the topic reads it**: use one that nobody can guess, or
  reserve it. There are 250 messages a day for free, and each change is one.
- **On an iPhone, set `updates = false`.** Its app cannot change a notification, and
  would show another one for each change. This way there is one when a problem starts,
  one if its severity changes and one when it ends. Android and the web can change
  them, with version 2.16 of the server or later.
- Critical alerts have the highest priority, warnings the usual one, and the rest, like
  what changes or ends, make no sound.
- Touching one opens the page of its alert, if `[web]` has its `url`. The links of the
  alert are buttons, up to three. In that page you can say that you are on it or
  silence it.
