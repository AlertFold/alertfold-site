---
title: "Healthchecks"
description: "Receive alerts when a check in Healthchecks goes down."
website: "https://healthchecks.io"
sidebar:
  order: 7
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

In Healthchecks, go to **Integrations** and add a webhook. Use the same settings for the
"down" and "up" events:

- **Method and URL:** `POST https://alerts.alertfold.com/api/v1/events`
- **Request headers:** `Authorization: Bearer the-token`
- **Request body:**

  ```
  {
    "status": "$STATUS",
    "exit_status": "$EXITSTATUS",
    "check": $JSON
  }
  ```

If you self-host Healthchecks and Alertfold has a private address, set
`INTEGRATIONS_ALLOW_PRIVATE_IPS=True` in Healthchecks.

A check that goes down opens a `task` alert with severity `warning`, which is resolved
when the check is up again. The title says that the job failed if it reported an exit
status. Otherwise it says that the check is down, because Healthchecks doesn't include the
reason.

Anyone who has a check's ping URL can report a successful run, so Alertfold treats it as a
secret. The check's identifier is stored in the database but never shown in messages or in
the web interface. For the same reason, alerts link to the Healthchecks home page and not
to the check.
