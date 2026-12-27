---
title: "Webhook"
description: "Send alerts as signed JSON to your own programs."
sidebar:
  order: 6
---

<!-- From Alertfold 0fa2c45dbae2, by scripts/docs.mjs. Change it there. -->

Use a webhook to send alerts to your own programs:

```toml
[[destinations]]
name = "archive"
[destinations.webhook]
url = "https://example.com/hooks/alertfold"
secret = { env = "ALERTFOLD_WEBHOOK_SECRET" }   # optional, signs each request
```

Alertfold sends a `POST` request with the alert as JSON when it opens, when its severity
changes and when it is resolved:

```json
{
  "id": 42,
  "source": "backups",
  "status": "open",
  "nature": "task",
  "severity": "critical",
  "title": "Backup failed",
  "summary": "",
  "service": null,
  "labels": {},
  "links": [],
  "count": 1,
  "first_seen": "2026-12-27T05:12:04Z",
  "last_seen": "2026-12-27T05:12:04Z",
  "resolved_at": null,
  "acknowledged_by": null,
  "silenced": null
}
```

Respond with any 2xx status to confirm delivery. Otherwise, Alertfold retries the request.
The same alert can be delivered more than once, so make your handler idempotent.

If `resolved_at` is later than `last_seen`, the source never reported the resolution and
the alert was closed by `stale_after_hours`.

## Verifying the signature

If the destination has a `secret`, each request includes two headers:

| Header | Value |
|---|---|
| `X-Alertfold-Timestamp` | Unix time in seconds |
| `X-Alertfold-Signature` | `sha256=` followed by a hexadecimal HMAC-SHA256 |

To verify a request, compute the HMAC-SHA256 of the timestamp, a dot and the raw request
body, using the secret as the key. Compare it with the header in constant time. To prevent
replay attacks, reject requests whose timestamp is more than a few minutes old.
