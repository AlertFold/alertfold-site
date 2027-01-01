---
title: "Gotify"
description: "Send push notifications with your own Gotify server."
website: "https://gotify.net"
sidebar:
  order: 5
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Send push notifications through your [Gotify](https://gotify.net) server:

1. In Gotify, go to **Apps**, create an application and copy its token. The token of a
   client doesn't work.
2. Add the destination:

   ```toml
   [[destinations]]
   name = "gotify"
   [destinations.gotify]
   url = "https://gotify.example.com"
   token = { env = "ALERTFOLD_GOTIFY_TOKEN" }
   tokens.security = { env = "ALERTFOLD_GOTIFY_SECURITY_TOKEN" }   # optional, another application by nature
   ```

Gotify messages can't be edited. You get one when an alert opens, when its severity
changes and when it is resolved.

Critical alerts are sent with priority 8, warnings with 5 and everything else, including
resolutions, with 2, which the Android app shows without a sound.

If `url` is set in `[web]`, tapping a notification on Android opens the alert, where you
can acknowledge or silence it. The alert's links are also listed in the message.
