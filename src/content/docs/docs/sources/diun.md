---
title: "Diun"
description: "Get notified when Diun finds new versions of your container images."
website: "https://crazymax.dev/diun/"
sidebar:
  order: 10
---

<!-- From Alertfold 4ca1f3d6a4f2, by scripts/docs.mjs. Change it there. -->

Add a webhook notifier to the Diun configuration:

```yaml
notif:
  webhook:
    endpoint: https://alerts.alertfold.com/api/v1/events
    method: POST
    headers:
      authorization: Bearer the-token
```

You are notified once per image version, even if several Diun instances report it.

| Diun status | Example message | Meaning |
|---|---|---|
| `new` | nginx 1.30.9 is available | Diun found a tag it hadn't seen before |
| `update` | nginx 1.30.9 was rebuilt | The same version was published again, often with security fixes |
| `update` | nginx 1.30 has changed | A floating tag now points to a newer version or a rebuild |

By default, Diun only watches the tag that is running. To be notified of newer versions,
set `watchMode` to `semver`.
