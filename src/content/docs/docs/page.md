---
title: "The page and the playground"
description: "See every alert, take it or silence it, and try your messages."
sidebar:
  order: 7
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

The page filters by status , category, severity and source, all at once, and the
address keeps the filter: save `/?nature=security&status=open` as a bookmark.
Choose the title of an alert to see all about it.

While an alert is open, its page has the same buttons as Telegram: to say that you are
on it and to silence it. Every message that can change shows who did it.

**`/playground`** shows how a message looks while you write its template, and sends
a test to the destination you choose:

- **Visual** shows the format as it is and each variable as a piece to move or
  delete. **Code** is the same template as text. The few that Visual cannot show,
  such as those that open one tag or another depending on a condition, are only for
  Code.
- **Values** come from an example or a real alert. Change any of them to see what
  happens with a long title, without a service or after three days. The real alert
  stays as it is.

It saves nothing: the **Configuration** tab has what to copy.

Set `url` in `[web]` to the address where you open the page, and each message
will link to the page of its alert, `/alerts/2`, which is there until the alert is
deleted. Alertfold cannot find the address out: when it sends an alert, nobody is
visiting the page.
