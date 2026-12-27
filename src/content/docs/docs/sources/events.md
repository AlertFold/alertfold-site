---
title: "Your own scripts"
description: "Send an alert from a script, a cron job or your own program."
sidebar:
  order: 1
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

```sh
curl https://alerts.example.com/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"status": "firing", "key": "backup/db-1", "nature": "task",
       "severity": "critical", "title": "Backup failed"}'

curl https://alerts.example.com/api/v1/events \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"status": "resolved", "key": "backup/db-1"}'
```

In Rust, there is `alertfold-sdk`.

One event, or a list of them, which is taken whole or not at all.

| Field | |
|---|---|
| `status` | `firing`, `resolved`, or `notice` for what happens once and has no end |
| `key` | What identifies the problem. The same key is the same problem |
| `nature` | `outage`, `degradation`, `security`, `vulnerability`, `update`, `task` |
| `severity` | `info`, `warning`, `critical` |
| `title` | |
| `summary`, `service` | Optional |
| `labels` | Optional, an object of texts |
| `links` | Optional, a list of `{"title", "url"}` |

`resolved` only needs the `key`. A `notice` is told once per key: give each
occurrence its own, such as `deploy/1.4.2`.
