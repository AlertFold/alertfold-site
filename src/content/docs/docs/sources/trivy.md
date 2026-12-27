---
title: "Trivy"
description: "Send the vulnerabilities of your images to Alertfold."
sidebar:
  order: 6
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

One report for each image:

```sh
trivy image --scanners vuln --severity HIGH,CRITICAL --list-all-pkgs=false \
  --format json --output report.json nginx:1.30.9
curl --fail -H "Authorization: Bearer $TOKEN" --data-binary @report.json \
  https://alerts.example.com/api/v1/events
```

Each image has up to two alerts, which end when a later report no longer has
those vulnerabilities:

- **With a fix**, as severe as the worst one: critical, warning for high, and
  information for the rest.
- **Without a fix yet**, always information. A route with
  `min_severity = "warning"` leaves these only in the page.

For Trivy, a fix is a newer version of the library. That does not mean that the
image has a version with it. To be told only of what an update really fixes, send
the reports of both, or `null` if there is no update:

```sh
jq -n --slurpfile current old.json --slurpfile update new.json \
  '{current: $current[0], update: $update[0]}'
```

An image is the same one in every version, so scan the one that runs. For one
that is no longer used, send `{"ArtifactName": "nginx:1.30.9"}`.
