---
title: Troubleshooting
description: Common problems and how to fix them.
---

Before looking at a specific problem:

- Run `alertfold check` to validate the configuration.
- Open the web interface, which shows failing sources and destinations with the last error.
- Check the logs with `docker compose logs alertfold`. Failed deliveries are logged there.

## Alertfold doesn't start

### Missing secret

An error that mentions a `secret in variable` means that the environment variable is missing or
empty. With Docker Compose, add it to `.env` and make sure `compose.yaml` contains
`env_file: .env`.

### Secret too short

Tokens of sources and the `secret` of a webhook need at least 32 characters, and the web
`password` at least 16. Generate a new one with `openssl rand -hex 32`, and change it in the tools
that use it too.

### Unknown field

A setting is misspelled or in the wrong section. In TOML, every setting after `[web]` belongs to
that section until the next one starts, so `listen` and `database` must be at the top of the
file.

### Can't open the database

The container runs as an unprivileged user. Named volumes work without changes, but if you use a
bind mount, the directory must be owned by that user:

```sh
sudo chown 65532:65532 ./data
```

## The web interface isn't reachable

In a container, set `listen` to `"0.0.0.0:8080"`. With `127.0.0.1`, Alertfold only accepts
connections from inside the container.

## A source gets an error

| Status | Solution |
|---|---|
| 401 | Check the token and that the header is `Authorization: Bearer your-token` |
| 403 | Add the nature to `allowed_natures` in the source |
| 413 | Send less data. The limit is 16 MB |
| 422 | Check that `kind` matches the tool. The response body describes the error |

## An alert was accepted but no message arrived

Find the alert in the web interface, then check these causes:

- No [route](/docs/routes) matches the alert.
- The alert was already open. Repeated events increase the counter and don't send a new message.
- The alert is silenced. You are only notified if its severity increases.
- It is an attack that CrowdSec or fail2ban blocked, and the destination has `grouping`. Those go in
  [one message a day](/docs/grouping#attacks).
- It failed on a server that is down, and the destination has
  [`wait_for_server`](/docs/grouping#when-a-server-is-down).
- The message arrived without a sound. By default, Telegram and Discord only make a sound for
  critical alerts. See `sound_from` in the
  [configuration reference](/docs/settings#destinationstelegram).

## An alert stays open

The source never reported that it was resolved. In Alertmanager, this happens when an alert ends
while it is muted. Set [`stale_after_hours`](/docs/sources/alertmanager#stale-alerts) to close
these alerts automatically.

If you send events from a script, make sure the `resolved` event uses exactly the same `key`.

## Telegram

### The link doesn't work

Each link can only be used once. Generate a new one with:

```sh
docker compose exec alertfold alertfold unlink NAME --config /etc/alertfold/alertfold.toml
```

### Topics aren't created in a group

Enable **Topics** in the group settings and make the bot an administrator with permission to
manage topics. Until then, alerts are sent to General.

### Buttons don't respond

Another program is probably reading updates from the same bot. Create a dedicated bot for
Alertfold.
