---
title: "Monitoring Alertfold"
description: "Use the health endpoints to monitor Alertfold from outside."
sidebar:
  order: 2
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

Alertfold can't alert you when the server it runs on goes down. If possible, run it on a
different server from the ones it watches, and check it with an external monitor that
notifies you through another service.

| Endpoint | Description |
|---|---|
| `/healthz` | Returns 200 while Alertfold is running and can read its database. Suitable as a liveness probe |
| `/healthz/deliveries` | Returns 503 when alerts have failed to reach a destination for about ten minutes, for example because the bot was removed from the group |

Don't use `/healthz/deliveries` to restart Alertfold, because a restart won't fix a
delivery problem. The web interface shows which destination is failing and why.
