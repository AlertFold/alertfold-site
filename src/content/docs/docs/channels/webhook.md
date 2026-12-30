---
title: "Webhook"
description: "Send alerts as signed JSON to your own programs."
sidebar:
  order: 7
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

Use a webhook to send alerts to your own programs:

```toml
[[destinations]]
name = "archive"
[destinations.webhook]
url = "https://example.com/hooks/alertfold"
secret = { env = "ALERTFOLD_WEBHOOK_SECRET" }   # optional, signs each request. At least 32 characters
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
  "about": [],
  "count": 1,
  "episode": 1,
  "recurring_since": "2026-12-27T05:12:04Z",
  "first_seen": "2026-12-27T05:12:04Z",
  "last_seen": "2026-12-27T05:12:04Z",
  "resolved_at": null,
  "returned_as": null,
  "acknowledged_by": null,
  "silenced": null
}
```

Respond with any 2xx status to confirm delivery. Otherwise, Alertfold retries the request.
The same alert can be delivered more than once, so make your handler idempotent.

If `resolved_at` is later than `last_seen`, the source never reported the resolution and
the alert was closed by `stale_after_hours`, or because the only
[copies](/docs/sources/copies) that still reported it went silent.

An alert that comes back within 30 minutes has a new `id`, and `episode` says which time in
a row it is. `recurring_since` is when the first of them began.

## Verifying the signature

If the destination has a `secret`, each request includes two headers:

| Header | Value |
|---|---|
| `X-Alertfold-Timestamp` | Unix time in seconds |
| `X-Alertfold-Signature` | `sha256=` followed by a hexadecimal HMAC-SHA256 |

To verify a request, compute the HMAC-SHA256 of the timestamp, a dot and the raw request
body, using the secret as the key. Compare it with the header in constant time. To prevent
replay attacks, reject requests whose timestamp is more than a few minutes old.
