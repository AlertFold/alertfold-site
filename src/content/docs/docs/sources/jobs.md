---
title: "Scheduled jobs"
description: "Get an alert when a backup or cron job fails or stops running."
sidebar:
  order: 2
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Use this source to monitor backups, cron jobs and other tasks that run on a schedule.
Each job reports when it finishes, and Alertfold opens an alert if a job fails or doesn't
report in time.

```toml
[[sources]]
name = "cron"
kind = "jobs"
token = { env = "ALERTFOLD_CRON_TOKEN" }

[[sources.jobs]]
name = "backup-db-1"
max_silence = "26h"
severity = "critical"   # defaults to "warning"
server = "db-1"         # optional, where the job runs
```

`max_silence` is the maximum time between two reports, in minutes (`"90m"`), hours
(`"26h"`) or days (`"8d"`). Leave some margin over the job's schedule. For a daily job,
26 hours allows for a slow run and for the extra hour when daylight saving time ends.

Report the result at the end of the job:

```sh
/usr/local/bin/backup
code=$?
curl -sS --fail --retry 5 --retry-connrefused --max-time 10 -o /dev/null \
  -H "Authorization: Bearer $TOKEN" \
  --data-urlencode "job=backup-db-1" --data-urlencode "status=$code" \
  https://alerts.alertfold.com/api/v1/events
exit "$code"
```

Saving the exit status and ending with it lets cron, systemd or whatever runs the script see
the failure too. Otherwise, the script ends with the result of `curl`.

| Field | Required | Description |
|---|---|---|
| `job` | Yes | Name of the job in the configuration |
| `status` | Yes | `ok`, `failed` or the exit status of the job, where `0` means success |
| `summary` | No | Details shown when the job fails, such as the last lines of its log |

A script that uses `set -e` exits at the first error, before it reaches the `curl`
command. Run the script from a wrapper that reports its exit status. Otherwise, you only
find out when `max_silence` expires.

Each job has at most one open alert, which is resolved the next time it reports success.
A job that has never reported is measured from the moment Alertfold first loaded it from
the configuration.

Overdue jobs are checked every 30 seconds, starting five minutes after Alertfold starts.
If Alertfold is down when a job reports and the retries fail, the job is marked as overdue
until its next successful run.

This source can't detect that Alertfold itself is down. Monitor its `/healthz` endpoint
with an external tool.
