---
title: "Discord"
description: "Send alerts to a Discord channel or forum with a webhook."
website: "https://discord.com"
sidebar:
  order: 3
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

1. In the channel settings, go to **Integrations → Webhooks**, create a webhook and copy
   its URL. Anyone with this URL can post to the channel, so treat it as a secret.
2. Add the destination:

   ```toml
   [[destinations]]
   name = "discord"
   [destinations.discord]
   webhook_url = { env = "ALERTFOLD_DISCORD_WEBHOOK" }
   sound_from = "critical"                    # less severe alerts are silent
   threads.security = 1234567890123456789     # optional, a thread by nature
   ```

In a forum channel, Alertfold creates one post for each nature. Discord doesn't let
webhooks create threads in text channels, so to use threads there, create them yourself
and set their IDs in `threads`. To copy a thread ID, enable Developer Mode in Discord and
choose **Copy Thread ID** from the thread's menu.

Discord only allows bots to add buttons, so messages sent through a webhook don't have
any. Set `url` in `[web]` to add a link that opens the alert, where you can acknowledge
or silence it.

Alerts can't mention users or roles, whatever text they contain.
