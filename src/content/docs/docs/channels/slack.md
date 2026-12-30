---
title: "Slack"
description: "Send alerts to Slack channels with a bot."
website: "https://slack.com"
sidebar:
  order: 2
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

1. [Create a Slack app](https://api.slack.com/apps) from scratch in your workspace.
2. Under **OAuth & Permissions**, add the `chat:write` bot token scope and install the
   app. Copy the bot token, which starts with `xoxb-`.
3. Invite the bot to the channel with `/invite @your-bot`.
4. Add the destination. The channel ID is at the bottom of the channel's **About** tab:

   ```toml
   [[destinations]]
   name = "slack"
   [destinations.slack]
   token = { env = "ALERTFOLD_SLACK_TOKEN" }
   channel = "C0123456789"
   channels.security = "C9876543210"     # optional, overrides the channel by nature
   ```

Invite the bot to every channel you configure. If it can't post to a nature's channel,
the alert goes to `channel` instead.

Slack messages don't have buttons yet. Set `url` in `[web]` to add a link to each message
that opens the alert, where you can acknowledge or silence it.

Alerts can't mention users or channels, whatever text they contain. Notification sounds
are controlled by each member's Slack settings.
