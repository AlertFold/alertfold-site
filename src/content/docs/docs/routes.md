---
title: Routing
description: Choose which destinations receive each alert.
sidebar:
  order: 4
---

By default, every alert is sent to every destination. Once you add a route, alerts are only
sent to the destinations of the routes they match.

```toml
# Send everything to the team chat
[[routes]]
destinations = ["team"]

# Also send critical outages and security alerts to my phone
[[routes]]
natures = ["outage", "security"]
min_severity = "critical"
destinations = ["phone"]
```

All matching routes apply, not only the first one. In this example, a critical outage is
sent to both `team` and `phone`. If several routes point to the same destination, it receives
the alert once.

| Setting | Default | Description |
|---|---|---|
| `destinations` | Required | Names of the destinations |
| `natures` | All | Natures to match: `outage`, `degradation`, `security`, `vulnerability`, `update` or `task` |
| `sources` | All | Names of the sources to match |
| `min_severity` | `"info"` | Minimum severity to match: `info`, `warning` or `critical` |

Alerts that don't match any route are still stored and shown in the web interface.

## Examples

### Send updates by email

New versions go to email and everything else goes to the team chat:

```toml
[[routes]]
natures = ["update"]
destinations = ["mail"]

[[routes]]
natures = ["outage", "degradation", "security", "vulnerability", "task"]
destinations = ["team"]
```

### Keep a source in the web interface only

If you have a `fail2ban` source and leave it out of every route, its alerts are only shown
in the web interface:

```toml
[[routes]]
sources = ["prometheus", "gatus", "backups"]
destinations = ["team"]
```

## Restricting a source

You can also limit what each source is allowed to do. If its token is leaked, these limits
apply regardless of the routes:

```toml
[[sources]]
name = "backups"
kind = "events"
token = { env = "ALERTFOLD_BACKUPS_TOKEN" }
allowed_natures = ["task"]
allowed_destinations = ["team"]
```

`allowed_natures` is only available for sources of kind `events`.
