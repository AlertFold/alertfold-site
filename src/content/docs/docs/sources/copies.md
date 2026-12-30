---
title: "Several copies of a tool"
description: "Run a tool twice for high availability without closing its alerts too early."
sidebar:
  order: 15
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

If you run two copies of a tool for high availability, both report the same problems, and the
first one that recovers would resolve the alert for both. To avoid it, give each copy a name in
the address that it sends to. It works with every kind of source except `jobs`:

```
https://alerts.alertfold.com/api/v1/events?copy=app-1
```

- Both copies share one alert, and it is resolved when every copy that reported it says so. The
  page of the alert shows which ones still report it.
- If the copies don't say the same of a problem, the alert shows the most severe of what they
  still report, and goes to the destinations of that report. As with any alert that changes,
  a destination that already has it keeps receiving it until it ends.
- Use a name that stays the same when the copy restarts, such as that of its server, and at
  most 100 characters.
- A copy that is removed never says that its problems ended. An alert is closed 48 hours after
  it ended for another copy, if the ones that still reported it have said nothing in that time.
  Have your tool repeat its active alerts at least once a day, so that a copy that still sees
  the problem isn't taken for a removed one.
- Reports without `copy` count as one more copy. A `resolved` event without it resolves the
  alert for all of them.

Don't name the copies of tools that already agree on what to send, such as an Alertmanager
cluster: any of them may send the end of an alert that another one reported.
