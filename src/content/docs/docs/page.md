---
title: "Web interface"
description: "Browse and silence alerts, and preview message templates."
sidebar:
  order: 7
---

<!-- From Alertfold 4ec5b7892f86, by scripts/docs.mjs. Change it there. -->

The dashboard shows open alerts, a timeline of recent ones and the health of your sources
and destinations. You can acknowledge or silence an open alert there or on its own page. In
a list of alerts, press `J` and `K` to go to the next and the previous one.

The theme follows your system. To use the other one, press the button at the right of the top
bar: your browser remembers it.

The list at `/alerts` can be filtered by status, category, severity and source. Filters
are kept in the URL, so you can bookmark a view such as `/alerts?nature=security`.

## Linking messages to alerts

Set `url` in `[web]` to the public address of Alertfold, and every message will include a
link to its alert:

```toml
[web]
url = "https://alerts.alertfold.com"
```

## Playground

Use `/playground` to preview a message template as you write it and to send a test
message to any destination.

- Edit the template in the **Visual** or **Code** tab. Some templates, such as those with
  conditional HTML tags, can only be edited as code.
- Under **Values**, pick a sample or a real alert and change its fields to see how the
  message handles long titles or missing values. This doesn't modify the alert.
- The playground doesn't save anything. When you are done, copy the result from the
  **Configuration** tab into `alertfold.toml`.
