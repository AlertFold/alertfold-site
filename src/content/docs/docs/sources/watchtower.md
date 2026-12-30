---
title: "Watchtower"
description: "Get notified when Watchtower updates a container, or fails to."
website: "https://containrrr.dev/watchtower/"
sidebar:
  order: 11
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

:::caution
Use a fork of Watchtower: [nicholas-fedor/watchtower](https://github.com/nicholas-fedor/watchtower)
or [beatkind/watchtower](https://github.com/beatkind/watchtower). The original,
`containrrr/watchtower`, is archived. Alertfold also works with it, but its last version,
1.7.1, didn't update any containers when tested with Docker 29.
:::

Set these environment variables in the Watchtower container:

```yaml
WATCHTOWER_NOTIFICATION_URL: "generic://alerts.alertfold.com/api/v1/events?@Authorization=Bearer%20the-token"
WATCHTOWER_NOTIFICATION_REPORT: "true"
WATCHTOWER_NOTIFICATION_TEMPLATE: "json.v1"
WATCHTOWER_NOTIFICATIONS_HOSTNAME: "app-1"
```

- Write the space in the token as `%20`, because Watchtower splits its URLs at spaces.
- If Alertfold isn't behind TLS, add `&disabletls=yes` to the URL.
- Set the hostname to a fixed name, different on each server. By default it is the ID of the
  Watchtower container, which changes when the container is recreated, and an open alert
  would never be resolved.

| Watchtower report | Nature | Severity |
|---|---|---|
| Container updated | `update` | `info` |
| New image for a container that is only monitored | `update` | `info` |
| Update failed | `task` | `warning` |
| Message without a report, such as the one sent at startup | `task` | `info` or `warning` |

An alert for a failed update is resolved when Watchtower finds the container up to date.
The rest are notices, sent once per image. The container may be stopped after a failed
update, so check it.

## Limitations

- Containers that Watchtower couldn't check are ignored, because every image built on the
  server is reported that way on each run. This includes images from a private registry
  that rejects Watchtower's credentials.
- Only nicholas-fedor's fork reports version numbers, and only for images with the
  `org.opencontainers.image.version` label.
- To turn off the startup message, set `WATCHTOWER_NO_STARTUP_MESSAGE` to `true`.
