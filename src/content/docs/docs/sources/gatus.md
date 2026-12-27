---
title: "Gatus"
description: "Send the alerts of Gatus to Alertfold."
sidebar:
  order: 3
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

```yaml
alerting:
  custom:
    url: https://alerts.example.com/api/v1/events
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

These are lines and not JSON because Gatus does not escape what it fills in.
`errors` goes last. `probe` is optional, and tells apart several Gatus that
watch the same things.
