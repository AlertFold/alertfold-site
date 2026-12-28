---
title: "Trivy"
description: "Track the vulnerabilities that Trivy finds in your container images."
website: "https://trivy.dev"
sidebar:
  order: 9
---

<!-- From Alertfold 4ca1f3d6a4f2, by scripts/docs.mjs. Change it there. -->

Scan each image and send the JSON report:

```sh
trivy image --scanners vuln --severity HIGH,CRITICAL --list-all-pkgs=false \
  --format json --output report.json nginx:1.30.9
curl --fail -H "Authorization: Bearer $TOKEN" --data-binary @report.json \
  https://alerts.alertfold.com/api/v1/events
```

Alertfold opens up to two alerts per image and resolves them when a later report no
longer contains the vulnerabilities:

- **Fixable vulnerabilities.** The severity depends on the worst one: `critical` for
  critical, `warning` for high and `info` for the rest.
- **Vulnerabilities without a fix.** Always `info`. To see these only in the web
  interface, use a route with `min_severity = "warning"`.

## Comparing with an update

Trivy considers a vulnerability fixable when the affected package has a patched version.
The image itself may not have been rebuilt with it yet. To be alerted only about
vulnerabilities that an image update fixes, scan both versions and send the two reports
together:

```sh
jq -n --slurpfile current old.json --slurpfile update new.json \
  '{current: $current[0], update: $update[0]}'
```

If no update is available, set `update` to `null`.

## Removing an image

Alerts are tracked by image name, regardless of the tag, so scan the version you are
running. When you stop using an image, resolve its alerts by sending
`{"ArtifactName": "nginx:1.30.9"}`.
