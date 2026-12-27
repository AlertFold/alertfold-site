---
title: "Alertmanager"
description: "Send the alerts of Prometheus and Loki to Alertfold."
sidebar:
  order: 2
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

```yaml
receivers:
  - name: alertfold
    webhook_configs:
      - url: https://alerts.example.com/api/v1/events
        send_resolved: true
        # The message changes by itself, so there is no need to group.
        http_config:
          authorization:
            credentials_file: /run/secrets/alertfold_token
```

Say what an alert is with a label in its rule:

```yaml
- alert: DiskSpaceLow
  labels:
    severity: warning
    nature: degradation
```

Without a `nature` label it is the `nature` of the source, if it has one, and
otherwise an outage if it is critical and degradation if not.

Some rules find something that happened, such as a login, and not a problem that
lasts. Their end only means that time passed. With the label `once: "true"` they
are a notice, which is never resolved, and the next time is a new one.

An alert that ends while Alertmanager mutes it, with a silence or an
`inhibit_rule`, is never resolved, because Alertmanager does not tell. What is
going on is repeated every `repeat_interval`, so `stale_after_hours` in the
source closes what is not. Make it more than twice that interval:

```toml
[[sources]]
name = "prometheus"
kind = "alertmanager"
stale_after_hours = 12 # repeat_interval: 4h
```

- The message says that there is no news of it, and not that it is resolved.
- It is closed when the source sends something else. If the source is down,
  nothing is closed.
- If it is still going on, the next time it is a new alert.

Leave it out for a source that does not repeat, such as Gatus or Trivy.

The link to Prometheus is only there if it opens from outside: start it with
`--web.external-url=https://prometheus.example.com`.
