---
title: "Email"
description: "Send alerts by email through SMTP or Resend."
sidebar:
  order: 5
---

<!-- From Alertfold 108412a3faa5, by scripts/docs.mjs. Change it there. -->

Email works through any SMTP server or [Resend](https://resend.com). It makes a good
backup for a chat destination. This example only emails critical alerts:

```toml
[[destinations]]
name = "mail"
[destinations.email]
from = "Alertfold <alerts@example.com>"
to = ["ops@example.com"]
[destinations.email.smtp]
host = "smtp.example.com"
username = "alerts@example.com"
password = { env = "ALERTFOLD_SMTP_PASSWORD" }

[[routes]]
min_severity = "critical"
destinations = ["mail"]
```

To use Resend, verify your domain there and replace the `smtp` section with:

```toml
[destinations.email.resend]
api_key = { env = "ALERTFOLD_RESEND_KEY" }
```

Alertfold sends an email when an alert opens, when its severity changes and when it is
resolved. All of them belong to the same thread.

## Encryption

SMTP uses STARTTLS on port 587 by default. For implicit TLS on port 465, set
`security = "tls"`. Alertfold refuses to send over an unencrypted connection unless you
set `security = "none"`.

## Recipients

`to`, `cc`, `bcc` and `reply_to` take lists of addresses, with up to 50 recipients in
total. With SMTP you can leave out `to` and only use `bcc`. Resend requires at least one
address in `to`.

You can override the sender and recipients for each nature. Anything you leave out is
inherited, and an empty list clears the inherited value:

```toml
[destinations.email.natures.security]
from = "Security <security@example.com>"
to = ["security-team@example.com"]
bcc = []
```

## Deliverability

Configure SPF, DKIM and DMARC for the domain in `from`, or your alerts may end up in the
spam folder. Your email provider's documentation explains which DNS records to add.
