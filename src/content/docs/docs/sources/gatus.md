---
title: "Gatus"
description: "Receive alerts from Gatus health checks."
website: "https://gatus.io"
sidebar:
  order: 4
---

<!-- From Alertfold 4ec5b7892f86, by scripts/docs.mjs. Change it there. -->

Add a custom alerting provider to the Gatus configuration:

```yaml
alerting:
  custom:
    url: https://alerts.alertfold.com/api/v1/events
    method: POST
    headers:
      Authorization: Bearer ${ALERTFOLD_TOKEN}
    body: |
      status=[ALERT_TRIGGERED_OR_RESOLVED]
      probe=eu
      group=[ENDPOINT_GROUP]
      name=[ENDPOINT_NAME]
      url=[ENDPOINT_URL]
      description=[ALERT_DESCRIPTION]
      errors=[RESULT_ERRORS]
    default-alert:
      failure-threshold: 3
      success-threshold: 2
      send-on-resolved: true
```

The body uses plain text because Gatus doesn't escape placeholders, which could produce
invalid JSON. Keep `errors` as the last line.

`probe` is optional. Use it to tell instances apart when several of them monitor the same
endpoints.
