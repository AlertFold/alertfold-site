---
title: "Beszel"
description: "Send the alerts of Beszel to Alertfold."
sidebar:
  order: 4
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

In Beszel, in Settings → Notifications, add this as a webhook and press the
button to test it:

```
generic://alerts.example.com/api/v1/events?template=json&@Authorization=Bearer the-token
```

Without TLS, add `&disabletls=yes`. If Alertfold has a private address, only an
administrator of Beszel can send there.

| Beszel says | Nature | Severity |
|---|---|---|
| A system is down | `outage` | `critical` |
| CPU, memory, disk, battery and the like, containers, services and network | `degradation` | `warning` |
| A certificate expires soon, or has expired | `task` | `warning`, `critical` |
| A disk (SMART) or a storage pool is failing | `degradation` | `warning`, `critical` |

Beszel does not tell when a disk or a storage pool is well again, so those are
notices. The others end when Beszel says so, and it does not always: not during
its quiet hours, nor if the system or the alert is paused or deleted. Use the
silences of Alertfold instead of the quiet hours of Beszel, or the alert stays
open.

Beszel only sends text, so this reads the titles of its version 0.21. One that it
does not know arrives as a notice.
