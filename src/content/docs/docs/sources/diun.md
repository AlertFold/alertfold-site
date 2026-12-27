---
title: "Diun"
description: "Send the new versions of your images to Alertfold."
sidebar:
  order: 7
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

```yaml
notif:
  webhook:
    endpoint: https://alerts.example.com/api/v1/events
    method: POST
    headers:
      authorization: Bearer the-token
```

Each version of an image is told once, however many Diun report it.

| Diun says | The message | |
|---|---|---|
| `new` | "nginx 1.30.9 is available" | A tag that Diun had not seen |
| `update` | "nginx 1.30.9 was rebuilt" | The same version, often with security fixes |
| `update` | "nginx 1.30 has changed" | A tag that moves: a newer version, or a rebuild |

On its own, Diun only looks at the tag that runs. To hear of newer versions, set
its `watchMode` to `semver`.
