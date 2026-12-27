---
title: "Telegram"
description: "A topic for each kind of alert, for you or for a group."
sidebar:
  order: 1
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

1. Create a bot with [@BotFather](https://t.me/BotFather) and put its token in
   the configuration.
2. Start Alertfold. It shows two links, and so does its page if it has a
   password:
   - **For you:** a private chat with the bot. It turns on the topics by itself.
   - **For a group:** so that several people see the alerts. Turn on **Topics**
     in the group to have it sorted too.
3. Open one and press **Start**. There is a button to send a test alert.

A link works once. To move to another chat, `alertfold unlink NAME` gives a new
one. Alerts that arrive before there is a chat wait for it.

The chat is kept under the name of the destination, so a destination that is
renamed has to be linked again.

To get the alerts yourself and in a group, or in several groups, add a
destination for each with the same token. Each one has its own link, and the
routes say which alerts go where: for example, all to the group and only the
critical ones to you.

An open alert has buttons, for anyone in the chat:

- **I'm on it:** every chat that has the alert, and the page, show who.
- **🔕 1 hour, 1 day or until it ends:** nobody gets new messages about that
  problem, even if it ends and comes back. The messages there are still change.
  If it gets worse than it was, it tells anyway. If it is still there when the
  time is over, it tells again.

Use a bot only for Alertfold: Telegram gives each message to one reader. For a
bot that something else already reads, write the `chat_id` in the configuration.
Then there are no buttons, unless you set `buttons = true` because nothing else
reads it.

Alertfold asks Telegram for what people write to the bot, so it can run where
nobody can reach it. If it has a public address, `webhook_url` has Telegram send
it there instead. See [Hardening](/docs/hardening).
