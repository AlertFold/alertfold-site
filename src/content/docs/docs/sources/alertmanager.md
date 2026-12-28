---
title: "Alertmanager"
description: "Receive alerts from Prometheus and Loki through Alertmanager."
website: "https://prometheus.io/docs/alerting/latest/alertmanager/"
sidebar:
  order: 3
---

<!-- From Alertfold 4ec5b7892f86, by scripts/docs.mjs. Change it there. -->

Add a webhook receiver to the Alertmanager configuration:

```yaml
receivers:
  - name: alertfold
    webhook_configs:
      - url: https://alerts.alertfold.com/api/v1/events
        send_resolved: true
        http_config:
          authorization:
            credentials_file: /run/secrets/alertfold_token
```

Alertfold deduplicates alerts itself, so you don't need to group them in Alertmanager.

## Nature and severity

Set the nature of an alert with a label in its rule:

```yaml
- alert: DiskSpaceLow
  labels:
    severity: warning
    nature: degradation
```

If a rule has no `nature` label, Alertfold uses the `nature` configured in the source. If
that isn't set either, critical alerts are treated as an `outage` and the rest as
`degradation`.

## One-off events

Some rules detect an event, such as a login, rather than an ongoing problem. Add the
label `once: "true"` to these rules. Each occurrence is then sent as a notice, which is
never resolved.

## Stale alerts

Alertmanager doesn't send a resolved notification if the alert ends while it is muted by
a silence or an inhibition rule. In Alertfold, that alert would stay open forever.

To avoid this, set `stale_after_hours` in the source. Alertmanager resends active alerts
every `repeat_interval`, so Alertfold can close the ones it hasn't received for a while.
Use a value greater than twice your `repeat_interval`:

```toml
[[sources]]
name = "prometheus"
kind = "alertmanager"
token = { env = "ALERTFOLD_ALERTMANAGER_TOKEN" }
stale_after_hours = 12   # for a repeat_interval of 4h
```

The message states that the source stopped reporting the alert, not that it was resolved.
If the source reports it again later, a new alert is opened.

Stale alerts are only closed while the source keeps sending other alerts, so an
Alertmanager outage doesn't close anything.

Don't use this option with sources that don't resend active alerts, such as Gatus or
Trivy.

## Prometheus links

Alerts include a link to Prometheus only if its URL is reachable from outside. Start
Prometheus with `--web.external-url=https://prometheus.example.com`.
