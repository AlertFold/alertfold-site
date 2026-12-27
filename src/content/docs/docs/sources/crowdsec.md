---
title: "CrowdSec"
description: "Send what CrowdSec sees and blocks to Alertfold."
sidebar:
  order: 8
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

In `/etc/crowdsec/notifications/alertfold.yaml`:

```yaml
type: http
name: alertfold
log_level: info
group_wait: 10s
max_retry: 5
timeout: 10s
format: |
  {{.|toJson}}
url: https://alerts.example.com/api/v1/events
method: POST
headers:
  Authorization: Bearer the-token
```

And in each profile of `profiles.yaml` that should tell:

```yaml
notifications:
  - alertfold
```

`cscli notifications test alertfold` sends an example. Each alert is a notice,
told once. Nobody is told when a ban ends.

| CrowdSec | The message | Severity |
|---|---|---|
| Decided something | "198.51.100.23 was banned: ssh-bf" | `info` |
| Is simulating | "198.51.100.23 would have been banned: ssh-bf" | `info` |
| Only saw it | "198.51.100.23 was not blocked: ssh-bf" | `warning` |

The last one needs a profile without decisions: with the standard ones, CrowdSec
only tells what it decides. What its `contexts` add is in the message.

The page has an area for CrowdSec: who attacks, from where, what and how. Its
bans are only there, and not in the lists of all the alerts. To tell apart the
servers of an attack that is not on a website, such as SSH, add a context named
`server`, for example in `/etc/crowdsec/contexts/alertfold.yaml`:

```yaml
context:
  server:
    - evt.Meta.machine
```

CrowdSec's own counters say if it works: whether it reads the logs and
understands them, and whether the servers ask it for the addresses to block. For
that, tell Alertfold where its Prometheus metrics are:

```toml
[[sources]]
name = "crowdsec"
kind = "crowdsec"
token = { env = "ALERTFOLD_CROWDSEC_TOKEN" }
metrics_url = "http://crowdsec:6060/metrics"
```

Alertfold reads them every minute, and keeps a day of them in memory. CrowdSec
only listens on 127.0.0.1 unless its `config.yaml` says otherwise in
`prometheus.listen_addr`. Nobody but Alertfold and Prometheus has to reach that
port: it has no password.

On a server that anyone can reach, this is many messages a day. A route with
`min_severity = "warning"` leaves the bans only in the page.
