---
title: "Custom events"
description: "Send alerts from scripts and applications with the HTTP API."
sidebar:
  order: 1
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Scripts and other tools can send alerts through the HTTP API, using a source of kind
`events`:

```sh
curl https://alerts.alertfold.com/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"status": "firing", "key": "backup/db-1", "nature": "task",
       "severity": "critical", "title": "Backup failed"}'
```

To resolve the alert, send the same key again:

```sh
curl https://alerts.alertfold.com/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"status": "resolved", "key": "backup/db-1"}'
```

For Rust programs, use the [`alertfold-sdk`](https://github.com/AlertFold/alertfold/tree/main/crates/alertfold-sdk) crate. It sends to
`/api/v1/events`, or to the path of one source with `Client::new(…).source("name")`.

## Event format

The request body is a JSON event or an array of events. If any event in an array is
invalid, the whole request is rejected.

| Field | Required | Description |
|---|---|---|
| `status` | Yes | `firing`, `resolved`, or `notice` for one-off events that are never resolved |
| `key` | Yes | Identifies the problem. Events with the same key belong to the same alert |
| `nature` | Yes | `outage`, `degradation`, `security`, `vulnerability`, `update` or `task` |
| `severity` | Yes | `info`, `warning` or `critical` |
| `title` | Yes | Short description of the problem |
| `summary` | No | Additional details |
| `service` | No | Affected service |
| `labels` | No | Object with string values |
| `links` | No | Array of objects with a `title` and a `url` |
| `about` | No | Array of objects with a `kind` and a `value`: [what the alert is about](/docs/sources/about) |

A `resolved` event only needs `status` and `key`.

A `notice` is delivered once per key. Use a different key for each occurrence, such as
`deploy/1.4.2`.
