---
title: "Proxmox Backup Server"
description: "Get an alert when a verification, a sync or another job fails in Proxmox Backup Server."
website: "https://www.proxmox.com/en/products/proxmox-backup-server/overview"
sidebar:
  order: 18
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

It needs a version of Alertfold newer than 0.0.4. In Proxmox Backup Server 3.3 or later, go
to **Configuration → Notifications →
Notification Targets → Add → Webhook** and use the same template as Proxmox VE, pointing to
`/api/v1/sources/pbs/events`:

- **URL:** `https://alerts.alertfold.com/api/v1/sources/pbs/events`
- **Method:** `POST`
- **Secrets:** add `token` with your source token
- **Headers:**
  - `Content-Type`: `application/json`
  - `Authorization`: `Bearer {{ secrets.token }}`
- **Body:**

  ```json
  {
    "title": {{ json title }},
    "message": {{ json message }},
    "severity": {{ json severity }},
    "timestamp": {{ timestamp }},
    "fields": {{ json fields }}
  }
  ```

Add a **Notification Matcher** targeting the webhook so events are sent. Check that
`notification-mode` is `notification-system` in every datastore and tape job: with
`legacy-sendmail`, which older versions use if it is unset, they only send email.

```toml
[[sources]]
name = "pbs"
kind = "pbs"
token = { env = "ALERTFOLD_PBS_TOKEN" }
# Set true to also receive an info notice for every successful job run.
# success_notices = false
```

| PBS event (`fields.type`) | Nature | Severity | Behavior |
|---|---|---|---|
| `prune`, `sync`, `verify`, `tape-backup` (with `job-id`) | `task` | `critical` | Opens on failure, resolves on next `info` success |
| `gc` | `task` | `critical` | The same, for each datastore |
| `tape-backup` (manual, no `job-id`) | `task` | `critical` | Notice |
| `tape-load` | `task` | `warning` | Notice |
| `acme` (a certificate wasn't renewed) | `degradation` | `warning` / `critical` | Daily notice per host (UTC) |
| `package-updates` | `update` | `info` | Daily notice per host (UTC) |
| `system-mail` (SMART, ZFS `zed`, `mdadm`) | `degradation` | `warning` / `critical` | Notice (parsed from title and message) |
| `system-mail` (clean ZFS scrub, `0 errors`) | `task` | `info` | Notice |
| `system-mail` (other root mail or unmatched storage mail) | `task` | `warning` | Notice |
| GUI **Test** (empty `fields`) | `task` | `info` | Notice |
| Unrecognized `fields.type` | `task` | mapped from severity | Notice |

Each job has its own alert, so several verification or sync jobs that share a datastore stay
separate. The documentation of PBS calls `verify` `verification`: Alertfold accepts both.

## Complete Proxmox Backup Server onboarding stack

Pair `kind = "pbs"` with the same companion sources used for Proxmox VE:

- **Scheduled jobs (`kind = "jobs"`):** catch a sync or verification schedule that stops running.
- **Host monitoring (`beszel` or `alertmanager`):** CPU, memory, datastore disk usage, and
  node-down detection.
- **External reachability (`gatus` or `uptimekuma`):** check PBS outside the watched host
  and monitor Alertfold's `/healthz`.
- **`[[servers]]`:** link the PBS hostname, FQDN, IP, and web UI domain so alerts from
  different tools appear together on the alert page.
- **Security (`crowdsec` or `fail2ban`):** cover SSH and port `8007` brute-force alerts.

## Limitations

- PBS doesn't send a notification for the backups that it receives. Proxmox VE reports them, as
  `vzdump`. To know that other clients still send theirs, use `kind = "jobs"`.
- Don't set `stale_after_hours` on `pbs`: PBS doesn't resend active alerts.
- Don't set `nature` on `pbs` unless you want every event on that source (including
  `package-updates`) to use that single nature.
- Frequent sync or prune schedules with `success_notices = true` generate one
  `info` notice per run. Route `info` quietly if you enable it.
