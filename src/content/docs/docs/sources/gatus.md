---
title: "Gatus"
description: "Receive alerts from Gatus health checks."
website: "https://gatus.io"
sidebar:
  order: 4
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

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

`probe` is optional. Use it to tell apart instances that check the same endpoints from
different places: each one has its own alerts.

Gatus has no high availability mode, so two copies with the same configuration check and
report everything twice. Keep the same `probe` in both, and
[name each copy](/docs/sources/copies) in `url`. Gatus reads environment variables there:

```yaml
    url: https://alerts.alertfold.com/api/v1/events?copy=${GATUS_COPY}
    default-alert:
      minimum-reminder-interval: 1h   # says again what is still failing
```

## Reading its checks

Alerts only say what goes wrong. If Alertfold can also reach the API of Gatus, the
[Websites](/docs/page#websites) page shows the uptime, the response time and the
certificate of every endpoint. It's optional, and it doesn't change the alerts:

```toml
[[sources]]
name = "gatus"
kind = "gatus"
token = { env = "ALERTFOLD_GATUS_TOKEN" }

[sources.read]
url = "http://gatus:8080"
place = "Lisbon"
```

| Option | Default | Description |
|---|---|---|
| `url` | | Address of Gatus, as Alertfold reaches it |
| `urls` | | Instead of `url`, the address of each copy |
| `copies` | `"one"` | `"dns"` if the name in `url` has an address for each copy |
| `place` | name of the source | Where it checks from, as the page shows it |
| `every` | `"60s"` | How often to read it, from `"10s"` to `"60m"` |
| `username`, `password` | | If Gatus asks for them. `password` is a secret, such as `{ env = "GATUS_PASSWORD" }` |
| `allow_http` | `false` | Allows `username` and `password` with an `http://` address |
| `open` | | Address of Gatus for people, linked from the page |

Alertfold only reads. The first time it takes the history that Gatus has, up to two weeks of
one check each minute, and then only what is new. To show certificates, set `metrics: true`
in Gatus.

By default, Gatus only keeps the last 100 results of each endpoint, and in memory. Alertfold
can't take what Gatus no longer has: to have more of it on the first read, or after Alertfold
was stopped, raise `storage.maximum-number-of-results` in Gatus and use a `storage.type` that
survives a restart.

The password isn't sent to an `http://` address, where others could read it on the way. If
Gatus is in the same private network, such as that of Docker, set `allow_http = true`.

## Several copies and several places

If you run several copies of the same Gatus, each one has its own history. List them in one
source, with `urls` or with `copies = "dns"`, such as for `tasks.gatus` in Docker Swarm or a
headless service in Kubernetes. Alertfold reads them all: when one stops, the others fill
the gap, and an endpoint is up if any copy reaches it.

Have all the copies running the first time that Alertfold reads them. Afterwards, Alertfold
only takes the checks of the last 48 hours from a copy that it couldn't reach.

A Gatus that checks from somewhere else is another source, with its own `place`. Endpoints
with the same group and name in several sources are shown as one website, which is down when
no place reaches it.
