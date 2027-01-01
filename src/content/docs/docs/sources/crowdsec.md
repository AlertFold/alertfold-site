---
title: "CrowdSec"
description: "Receive CrowdSec decisions and monitor its health."
website: "https://www.crowdsec.net"
sidebar:
  order: 12
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Create `/etc/crowdsec/notifications/alertfold.yaml`:

```yaml
type: http
name: alertfold
log_level: info
group_wait: 10s
max_retry: 5
timeout: 10s
format: |
  {{.|toJson}}
url: https://alerts.alertfold.com/api/v1/events
method: POST
headers:
  Authorization: Bearer the-token
```

Then enable it in each profile of `profiles.yaml` that should send alerts:

```yaml
notifications:
  - alertfold
```

Run `cscli notifications test alertfold` to send a test alert.

CrowdSec alerts are sent as notices. You aren't notified when a ban expires.

| Decision | Example message | Severity |
|---|---|---|
| Applied | 198.51.100.23 was banned: ssh-bf | `info` |
| Simulated | 198.51.100.23 would have been banned: ssh-bf | `info` |
| None | 198.51.100.23 was not blocked: ssh-bf | `warning` |

CrowdSec's default profiles only notify about alerts that result in a decision. To
receive the others, add a profile without decisions. Any context you have configured in
CrowdSec is included in the message.

A server exposed to the internet can generate many bans a day. A destination with `grouping`
gets [one message a day](/docs/grouping) about them, and an alert if there are many more
than usual. To see blocked attacks only in the web interface, use a route with
`min_severity = "warning"`: the alert about many more than usual is a warning, so you still get it.

## CrowdSec dashboard

The Attacks page of the web interface shows the source addresses,
countries, targets and scenarios of each attack. Bans are listed there instead of in the main
alert list.

To identify the server targeted by attacks that aren't against a website, such as SSH,
add a `server` context, for example in `/etc/crowdsec/contexts/alertfold.yaml`:

```yaml
context:
  server:
    - evt.Meta.machine
```

## Health metrics

Alertfold can read CrowdSec's Prometheus metrics to check that it is parsing your logs
and that your bouncers are requesting decisions. Set `metrics_url` in the source:

```toml
[[sources]]
name = "crowdsec"
kind = "crowdsec"
token = { env = "ALERTFOLD_CROWDSEC_TOKEN" }
metrics_url = "http://crowdsec:6060/metrics"
```

The metrics are read every minute, and the last 24 hours are kept in memory.

CrowdSec exposes metrics on `127.0.0.1` by default. To change this, set
`prometheus.listen_addr` in its `config.yaml`. The endpoint has no authentication, so
only make it reachable from Alertfold and Prometheus.

## Server locations

To show your servers on the attack map, add their coordinates:

```toml
[[places]]
name = "Lisbon"
latitude = 38.72
longitude = -9.14
servers = ["edge-1", "db-1"]
```

If `metrics_url` is set and a server has the same name as its CrowdSec bouncer, the map
also marks it when it stops requesting decisions.
