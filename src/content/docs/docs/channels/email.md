---
title: "Email"
description: "Alerts by email, with any mail server or with Resend."
sidebar:
  order: 5
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

A second way, for when Telegram is down or somebody does not use it:

```toml
[[destinations]]
name = "mail"
[destinations.email]
from = "Alertfold <alerts@example.com>"
to = ["ops@example.com"]
[destinations.email.smtp]             # any mail server
host = "smtp.example.com"
username = "alerts@example.com"
password = { env = "ALERTFOLD_SMTP_PASSWORD" }

[[routes]]
min_severity = "critical"
destinations = ["mail"]
```

With [Resend](https://resend.com), use this instead of `smtp`, and a `from` of a
domain that is verified there:

```toml
[destinations.email.resend]
api_key = { env = "ALERTFOLD_RESEND_KEY" }
```

- An email cannot change after it is sent. There is one when a problem starts, one
  if its severity changes and one when it ends, in the same conversation. Choose
  with a route what is worth one.
- SMTP uses STARTTLS on port 587. For TLS from the start, on port 465, set
  `security = "tls"`. Without encryption nothing is sent, unless `security = "none"`.
- Everything about who is up to you: `from`, with or without a name, and lists of
  addresses in `to`, `cc`, `bcc` and `reply_to`. Those in `to` and `cc` see each
  other, and **nobody sees those in `bcc`**. There can be 50 in all.
- With SMTP, `to` can be left out to have everybody in `bcc`. Resend needs at least
  one address in `to`.
- Set them once for everything, and change only what is different for some
  natures. An empty list is nobody:

  ```toml
  [destinations.email.natures.security]
  from = "Security <security@example.com>"
  to = ["security-team@example.com"]
  bcc = []
  ```
- To keep them out of the spam folder, the domain of `from` needs SPF, DKIM and
  DMARC. Whoever sends your email says how.

`/playground` shows the text and sends a test.
