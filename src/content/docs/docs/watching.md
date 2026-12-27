---
title: "Watch Alertfold"
description: "Two checks, so that something outside can tell you that it is down."
sidebar:
  order: 2
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

Alertfold cannot tell you that the server it runs on is down. Run it away from
what it watches, and have something outside check these two, and tell you in
another way than Alertfold:

- `/healthz` answers 200 while Alertfold works. Use it to restart it, too.
- `/healthz/deliveries` answers 503 when an alert has not reached a destination
  after about ten minutes, as when a bot was removed from its group. The page
  says which one and why. Restarting does not fix it.
