---
title: Getting started
description: Install Alertfold with Docker, connect a Telegram chat and send your first alert.
---

This guide sets up Alertfold with Docker Compose and sends alerts to Telegram. You need a
server with Docker and a Telegram account. To use a different
[destination](/docs/channels/slack), replace the last block of the configuration file.

:::caution[Alpha]
Alertfold is in alpha, and releases may contain breaking changes. Read the release notes
and [back up the database](/docs/backups) before upgrading.
:::

## 1. Create the configuration

Create a bot with [@BotFather](https://t.me/BotFather) in Telegram and copy its token.
Then create `alertfold.toml` in an empty directory:

```toml
# alertfold.toml
listen = "0.0.0.0:8080"
database = "/data/alertfold.db"

[web]
password = { env = "ALERTFOLD_WEB_PASSWORD" }

[[sources]]
name = "scripts"
kind = "events"
token = { env = "ALERTFOLD_SCRIPTS_TOKEN" }

[[destinations]]
name = "me"
[destinations.telegram]
token = { env = "ALERTFOLD_TELEGRAM_TOKEN" }
```

The configuration only references secrets. Put their values in a `.env` file in the same
directory. The password needs at least 16 characters, and the source token at least 32. You can
generate each one with `openssl rand -hex 32`:

```sh
# .env
ALERTFOLD_WEB_PASSWORD=your-generated-password
ALERTFOLD_SCRIPTS_TOKEN=your-generated-token
ALERTFOLD_TELEGRAM_TOKEN=your-bot-token
```

## 2. Start Alertfold

Create `compose.yaml`:

```yaml
# compose.yaml
services:
  alertfold:
    image: ghcr.io/alertfold/alertfold:0.0.3
    container_name: alertfold
    restart: unless-stopped
    env_file: .env
    ports:
      - 127.0.0.1:8080:8080
    volumes:
      - ./alertfold.toml:/etc/alertfold/alertfold.toml:ro
      - alertfold:/data
volumes:
  alertfold:
```

Validate the configuration, then start the container:

```sh
docker compose run --rm alertfold check --config /etc/alertfold/alertfold.toml
docker compose up -d
```

## 3. Connect your chat

Alertfold logs a link for a private chat and another one for a group:

```sh
docker compose logs alertfold
```

Open the private chat link and press **Start**. Topics are created automatically, and the
bot offers to send a test alert.

## 4. Send an alert

Use the token of the `scripts` source to send an event:

```sh
curl http://127.0.0.1:8080/api/v1/events \
  -H "Authorization: Bearer your-generated-token" \
  -d '{"status": "firing", "key": "backup/db-1", "nature": "task",
       "severity": "warning", "title": "Backup of db-1 failed"}'
```

The alert appears in the Tasks topic. To resolve it, send the same `key` with
`"status": "resolved"`. The original message is updated.

You can also open `http://127.0.0.1:8080` and sign in as `admin` with the password from
your `.env` file.

## Next steps

- [Connect your tools](/docs/sources)
- [Configure routes](/docs/routes) to send alerts to different destinations
- [Secure the web interface](/docs/hardening) before exposing Alertfold. It serves plain
  HTTP, so you need a reverse proxy with TLS
- [Monitor Alertfold](/docs/watching) from another server
