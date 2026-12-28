---
title: "GitHub"
description: "Receive Dependabot, code scanning, secret scanning and workflow alerts from GitHub."
website: "https://github.com"
sidebar:
  order: 8
---

<!-- From Alertfold 4ec5b7892f86, by scripts/docs.mjs. Change it there. -->

In your repository, go to **Settings → Webhooks** and add a webhook:

- **Payload URL:** `https://alerts.alertfold.com/api/v1/events`. It must be reachable from
  the internet.
- **Content type:** `application/json`.
- **Secret:** the token of the source. You can use the same source for several
  repositories.
- **Events:** choose **Let me select individual events** and select the ones in this
  table. Any other event is ignored.

| Event | Nature | Severity |
|---|---|---|
| Dependabot alerts | `vulnerability` | `critical` for critical, `warning` for high, `info` for the rest |
| Code scanning alerts | `vulnerability` | Same as Dependabot. For rules that aren't about security, `warning` for errors and `info` for the rest |
| Secret scanning alerts | `security` | `critical`. The message includes the type of secret but never its value |
| Workflow runs | `task` | `warning` |

Alerts are resolved when GitHub reports them as fixed or closed. A workflow alert is
resolved when the workflow succeeds again. Workflow runs and code scanning alerts are only
reported for the default branch.

GitHub doesn't retry failed deliveries. If Alertfold was unavailable, you can resend them
from **Recent deliveries** in the webhook settings.
