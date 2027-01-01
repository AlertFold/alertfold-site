---
title: "What alerts are about"
description: "How alerts of different tools about the same server, website or image are related."
sidebar:
  order: 14
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Alertfold reads from each alert the things that other tools may also report on. The page of
an alert uses them to list the related ones, and you can
[group messages](/docs/grouping#grouping-by-what-alerts-are-about) by them.

| Kind | Example | Read from |
|---|---|---|
| `server` | `db-1` | Alertmanager (`server`, `nodename`, `hostname`, `host`, `node` or `instance` label, in that order), Beszel, Watchtower, fail2ban, CrowdSec (`server` context), and `server` in a scheduled job |
| `site` | `shop.example.com` | Gatus, Uptime Kuma, CrowdSec, and Alertmanager if the label is a URL |
| `image` | `nginx` | Trivy, Diun, Watchtower and Alertmanager (`image` label) |
| `repository` | `acme/shop` | GitHub, and Trivy if the image has the `org.opencontainers.image.source` label |
| `address` | `198.51.100.23` | CrowdSec and fail2ban |
| `advisory` | `CVE-2022-48174` | Trivy and Dependabot |

Ports, image tags, uppercase letters and the like are ignored: `Edge-1:9100` is `edge-1`,
and `docker.io/library/nginx:1.30` is `nginx`. A website with an IP address, or with a name
without dots, is a server. A host that Gatus or Uptime Kuma checks without HTTP, such as
with a ping or a TCP port, is both a server and a website.

Custom events can say what they are about:

```json
{"status": "firing", "key": "replica/db-1", "nature": "degradation", "severity": "warning",
 "title": "The replica is behind", "about": [{"kind": "server", "value": "db-1"}]}
```

## Names of servers

Alertfold never guesses that two names are the same server. If your tools call one in
different ways, list them:

```toml
[[servers]]
name = "edge-1"
aliases = ["edge-1.example.com", "10.20.0.11"]
sites = ["shop.example.com"]
```

`sites` are the websites that only run on that server, so that an outage of one of them is
related to what happens there. Leave out those that run on several servers.

When Alertfold starts, it also applies new names to the alerts it already has, and moves
the alerts of a website that is now on another server. Removing a name only affects the
alerts that are reported from then on.

## Related alerts

- **About the same thing:** alerts that share a website, image, repository or vulnerability.
- **On the same server, around the same time:** alerts that were open within 30 minutes of
  each other. They may be unrelated.

An alert with an `address` is an attack, and is only related to others from the same
address. CrowdSec and fail2ban alerts about a range, a country or a list of addresses
aren't related to anything.
