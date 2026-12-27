---
title: Choose what goes where
description: Send each kind of alert to one channel, to several or to none.
sidebar:
  order: 4
---

Without routes, every alert goes to every destination. With the first `[[routes]]`, an alert
only goes where a route says.

```toml
# Everything, to the chat of the team
[[routes]]
destinations = ["team"]

# What is urgent, also to my phone
[[routes]]
natures = ["outage", "security"]
min_severity = "critical"
destinations = ["phone"]
```

**Every route that matches counts**, and not only the first one. A critical outage goes to
`team` and to `phone`, once to each.

| Setting | Default | |
|---|---|---|
| `destinations` | | The names of one or more destinations |
| `natures` | all | Only these: `outage`, `degradation`, `security`, `vulnerability`, `update`, `task` |
| `sources` | all | Only from the sources with these names |
| `min_severity` | `"info"` | This severe or more: `info`, `warning`, `critical` |

An alert that no route matches is not lost: it is in the page.

## Some examples

Only in the page, and in no chat, what fail2ban bans:

```toml
[[routes]]
sources = ["prometheus", "gatus", "backups"]
destinations = ["team"]
```

New versions by email, and the rest to the chat:

```toml
[[routes]]
natures = ["update"]
destinations = ["mail"]

[[routes]]
natures = ["outage", "degradation", "security", "vulnerability", "task"]
destinations = ["team"]
```

## Limit what a source can do

A route says where alerts go. To make sure that a token which leaks cannot be used for more
than its job, put the limit in the source:

```toml
[[sources]]
name = "backups"
kind = "events"
token = { env = "ALERTFOLD_BACKUPS_TOKEN" }
allowed_natures = ["task"]
allowed_destinations = ["team"]
```

`allowed_natures` is only for `kind = "events"`. The page shows the alerts of every source.
