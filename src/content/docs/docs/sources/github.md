---
title: "GitHub"
description: "Send Dependabot, code scanning, leaked secrets and failed workflows to Alertfold."
sidebar:
  order: 5
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

In a repository, in Settings → Webhooks, add one:

- **Payload URL:** `https://alerts.example.com/api/v1/events`. GitHub has to be
  able to reach it from the internet.
- **Content type:** `application/json`.
- **Secret:** the token of the source. GitHub signs with it what it sends, so
  several webhooks can share a source.
- **Events:** choose "Let me select individual events" and the ones of the table.
  The others are taken and ignored.

| Event | Nature | Severity |
|---|---|---|
| Dependabot alerts | `vulnerability` | `critical`, `warning` if it is high, `info` for the rest |
| Code scanning alerts | `vulnerability` | The same. If the rule is not about security, `warning` for an error and `info` for the rest |
| Secret scanning alerts | `security` | `critical`. It says what kind of secret, never which one |
| Workflow runs | `task` | `warning` |

They end when GitHub says that they are fixed or closed, and a workflow when it
works again. Workflows and code scanning only count in the default branch: those
of a pull request are already told there.

GitHub does not try again if Alertfold does not answer. What was lost can be sent
again from "Recent deliveries", in the settings of the webhook.
