---
title: "Uptime Kuma"
description: "Receive alerts from Uptime Kuma monitors."
website: "https://uptime.kuma.pet"
sidebar:
  order: 5
---

<!-- From Alertfold 4ec5b7892f86, by scripts/docs.mjs. Change it there. -->

In Uptime Kuma, go to **Settings → Notifications** and add one of type **Webhook**. You can
test it from the same page:

- **Post URL:** `https://alerts.alertfold.com/api/v1/events`
- **Request Body:** `Preset - application/json`
- **Additional Headers:** `{"Authorization": "Bearer the-token"}`

Then turn it on in each monitor, or select **Default enabled** and **Apply on all existing
monitors**.

| Uptime Kuma alert | Nature | Severity |
|---|---|---|
| Monitor down | `outage` | `critical` |
| Push monitor down, such as a job that didn't report | `task` | `warning` |
| Certificate or domain about to expire | `task` | `warning` |

The monitor's groups and tags are added as labels. The link to the monitored page doesn't
include the query string, and is left out if the URL has a username or a password.

## Limitations

- Uptime Kuma identifies monitors by number, so each instance needs its own source.
- Uptime Kuma doesn't report when a certificate or a domain is renewed, so those alerts are
  sent as notices.
- Uptime Kuma doesn't send a notification when a monitor that was down is paused or deleted,
  or recovers during a maintenance window. The alert then stays open in Alertfold.
- If a group and its monitors all use the notification, an outage opens an alert for each
  of them. Turn it on in only one of the two.
