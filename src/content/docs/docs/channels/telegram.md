---
title: "Telegram"
description: "Send alerts to a private chat or a group in Telegram, sorted into topics."
website: "https://telegram.org"
sidebar:
  order: 1
---

<!-- From Alertfold 4ca1f3d6a4f2, by scripts/docs.mjs. Change it there. -->

1. Create a bot with [@BotFather](https://t.me/BotFather) and add its token to the
   configuration:

   ```toml
   [[destinations]]
   name = "ops"
   [destinations.telegram]
   token = { env = "ALERTFOLD_TELEGRAM_TOKEN" }
   ```

2. Start Alertfold. It logs two links, which also appear in the web interface if it has
   a password:
   - **Private chat:** topics are enabled automatically.
   - **Group:** use this one to share alerts with your team. To sort them into topics,
     enable **Topics** in the group settings and make the bot an administrator with
     permission to manage topics.
3. Open one of the links and press **Start**. You can then send a test alert from the
   chat.

Each link works once. To connect a different chat, run `alertfold unlink NAME` to get a
new link. Alerts received before a chat is connected are delivered once it is.

The chat is stored under the destination's name. If you rename the destination, you need
to connect it again.

## Multiple chats

To send alerts to several chats, add one destination per chat with the same bot token.
Each destination gets its own link. Use routes to decide what goes where, for example
everything to the group and only critical alerts to you.

## Buttons

Open alerts have buttons that anyone in the chat can use:

- **I'm on it** acknowledges the alert. Your name appears in every chat that received it
  and in the web interface.
- **1 hour**, **1 day** and **Until it ends** silence the alert. Existing messages keep
  updating, but no new ones are sent, even if the problem is resolved and comes back.
  You are notified again if the severity increases, or if the problem is still open when
  the silence expires.

## Using an existing bot

Use a dedicated bot if you can. Telegram delivers each update to a single consumer, so
two programs can't read from the same bot. If another program already uses it, set
`chat_id` in the configuration. Buttons are then disabled. Set `buttons = true` only if
nothing else reads from the bot.

## Polling and webhooks

By default, Alertfold polls Telegram for updates and doesn't need to be reachable from
the internet. If it has a public address, you can set `webhook_url` to receive updates
through a webhook instead. See
[Securing the Telegram webhook](/docs/hardening#securing-the-telegram-webhook).
