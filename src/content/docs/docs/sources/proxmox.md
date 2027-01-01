---
title: "Proxmox VE"
description: "Get an alert when a backup, a replication or a disk fails in Proxmox VE."
website: "https://www.proxmox.com/en/products/proxmox-virtual-environment/overview"
sidebar:
  order: 17
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

It needs a version of Alertfold newer than 0.0.4. In Proxmox VE 8.3 or later, go to **Datacenter → Notifications → Notification Targets →
Add → Webhook**:

- **URL:** `https://alerts.alertfold.com/api/v1/sources/proxmox/events`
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

Use `{{ json ... }}` so multi-line logs and quotes produce valid JSON, and keep
`{{ timestamp }}` unquoted.

Creating a target alone doesn't send anything. Add a **Notification Matcher** that targets
it, and clear any legacy `mailto` setting on backup jobs in `/etc/pve/jobs.cfg` (and set
`notification-mode` to `notification-system` or `auto` if a job explicitly sets
`legacy-sendmail`) so backups go through the central notification system.

```toml
[[sources]]
name = "proxmox"
kind = "proxmox"
token = { env = "ALERTFOLD_PROXMOX_TOKEN" }
# Set true to also receive an info notice when a scheduled backup succeeds.
# success_notices = false
```

| Proxmox VE event (`fields.type`) | Nature | Severity | Behavior |
|---|---|---|---|
| `vzdump` (with `job-id`) | `task` | `critical` / `warning` | Opens on failure, resolves on next `info` success |
| `vzdump` (manual or **Run now**, no `job-id`) | `task` | `critical` / `warning` | Notice (never cross-resolves unrelated manual runs) |
| `replication` | `degradation` | `critical` | Notice. Proxmox reports the first three failures, and then fewer |
| `fencing` | `outage` | `critical` | Notice when fencing starts, and another when it succeeds |
| `multipath` | `degradation`, or `task` if `info` | mapped from severity | Notice |
| `package-updates` | `update` | `info` | Daily notice per host (UTC) |
| `system-mail` (SMART, ZFS `zed`, `mdadm`) | `degradation` | `warning` / `critical` | Notice (parsed from title and message) |
| `system-mail` (clean ZFS scrub, `0 errors`) | `task` | `info` | Notice |
| `system-mail` (other root mail or unmatched storage mail) | `task` | `warning` | Notice |
| GUI **Test** (empty `fields`) | `task` | `info` | Notice |
| Unrecognized `fields.type` | `task` | mapped from severity | Notice |

## Complete Proxmox onboarding stack

Proxmox webhooks don't detect a dead node, a backup that never ran, or brute-force attempts
against SSH and port `8006`. Combine `kind = "proxmox"` (and `kind = "pbs"` if you run
Proxmox Backup Server) with Alertfold's existing sources:

```toml
[[sources]]
name = "proxmox"
kind = "proxmox"
token = { env = "ALERTFOLD_PROXMOX_TOKEN" }

[[sources]]
name = "backup-watchdog"
kind = "jobs"
token = { env = "ALERTFOLD_BACKUP_WATCHDOG_TOKEN" }

[[sources.jobs]]
name = "vzdump-nightly"
max_silence = "26h"
severity = "critical"
server = "pve-1"

[[servers]]
name = "pve-1"
aliases = ["pve-1.example.com", "10.20.0.10"]
sites = ["pve.example.com"]
```

From a `vzdump` hookscript attached via `script /usr/local/bin/vzdump-alertfold-hook.sh` in
`/etc/pve/jobs.cfg`, ping the `jobs` source so a silent or disabled backup still alerts
when `max_silence` expires. `vzdump` doesn't inherit shell environment variables, so keep the
token in a file. Only root can read those in `/etc/pve/priv/`, and every node of the cluster
has them:

```sh
#!/bin/sh
# Save as /usr/local/bin/vzdump-alertfold-hook.sh (chmod +x)
phase="$1"
case "$phase" in
  job-end)   status=ok ;;
  job-abort) status=failed ;;
  *)         exit 0 ;;
esac
token=$(cat /etc/pve/priv/alertfold-watchdog.token)
curl -sS --fail --retry 5 --retry-connrefused --max-time 10 -o /dev/null \
  -H "Authorization: Bearer $token" \
  --data-urlencode "job=vzdump-nightly" \
  --data-urlencode "status=$status" \
  https://alerts.alertfold.com/api/v1/sources/backup-watchdog/events \
  || echo "alertfold report failed" >&2
exit 0
```

Note that `vzdump` calls `job-end` even when an individual guest fails (`backup-abort`).
The `jobs` watchdog checks that the schedule ran; `kind = "proxmox"` reports guest and job
failures.

In a cluster, a job for all nodes runs the script on each of them, so install it on every
node. Any of them would close the alert of the others: add a `[[sources.jobs]]` for each node,
such as `vzdump-pve-1`, and report `job=vzdump-$(hostname)`.

Add host monitoring with [Beszel](/docs/sources/beszel) or
[Alertmanager](/docs/sources/alertmanager) (`node_exporter` /
`prometheus-pve-exporter`) so `wait_for_server = true` can suppress downstream alerts while
a node is down. Run [Gatus](/docs/sources/gatus) or [Uptime Kuma](/docs/sources/uptimekuma)
**outside** the watched Proxmox host to monitor both the node (`icmp://`) and Alertfold's
`/healthz`. Add [CrowdSec](/docs/sources/crowdsec) or [fail2ban](/docs/sources/fail2ban)
for SSH and web UI brute-force alerts.

## Limitations

- Don't set `stale_after_hours` on `proxmox`: Proxmox doesn't resend active alerts.
- Don't set `nature` on `proxmox` unless you want every event on that source (including
  `fencing` and `package-updates`) to use that single nature.
- Proxmox doesn't send resolved events for `fencing`, `replication`, `package-updates`, or
  `system-mail`, so those are sent as notices.
- A failed scheduled backup stays open until the schedule succeeds. Proxmox doesn't say which
  job **Run now** belongs to, so its success doesn't close the alert.
- `success_notices = true` sends an `info` notice for every successful run; route `info`
  quietly so routine backups don't wake you.
