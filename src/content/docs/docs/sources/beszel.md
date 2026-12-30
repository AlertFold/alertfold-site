---
title: "Beszel"
description: "Receive server and container alerts from Beszel."
website: "https://beszel.dev"
sidebar:
  order: 6
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

In Beszel, go to **Settings → Notifications** and add this webhook URL. You can test it
from the same page:

```
generic://alerts.alertfold.com/api/v1/events?template=json&@Authorization=Bearer the-token
```

If Alertfold isn't behind TLS, add `&disabletls=yes`. If it has a private address, only
Beszel administrators can send notifications to it.

| Beszel alert | Nature | Severity |
|---|---|---|
| System down | `outage` | `critical` |
| CPU, memory, disk, battery, containers, services, network and similar | `degradation` | `warning` |
| Certificate about to expire, or expired | `task` | `warning` or `critical` |
| Disk (SMART) or storage pool failure | `degradation` | `warning` or `critical` |

## Limitations

- Beszel doesn't report when a disk or a storage pool recovers, so those alerts are sent
  as notices.
- Beszel doesn't send a resolved notification during quiet hours, or if the system or the
  alert is paused or deleted. The alert then stays open in Alertfold. Silence alerts in
  Alertfold instead of using quiet hours.
- Beszel only sends text, so Alertfold identifies alerts by their title. It supports the
  titles used in Beszel 0.21. Alerts it doesn't recognize are sent as notices.
