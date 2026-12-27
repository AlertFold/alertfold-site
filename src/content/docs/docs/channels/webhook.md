---
title: "Webhook"
description: "Every alert as signed JSON, for your own programs."
sidebar:
  order: 6
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

A `webhook` destination gets the incident as JSON when it starts, when its
severity changes and when it ends. With a `secret`, each request has:

- `X-Alertfold-Timestamp`: seconds since 1970.
- `X-Alertfold-Signature`: `sha256=` and the HMAC-SHA256, in hexadecimal, of the
  timestamp, a dot and the body.

Compare the signature in constant time, and refuse a timestamp that is a few
minutes old. The same incident may arrive twice.

If its `resolved_at` is after its `last_seen`, nobody said that it ended: it was
closed by `stale_after_hours`.
