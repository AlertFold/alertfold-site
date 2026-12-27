---
title: Get started
description: Run Alertfold with Docker, connect a chat and send the first alert.
---

Alertfold is one program with one file of configuration. You need a server with
Docker and, for this example, a Telegram account. With [another channel](/docs/channels/ntfy)
only the last block of the file changes.

:::caution[Alpha]
It works, but anything can change from one version to the next. Read what changed
before you update, and [keep a copy of the database](/docs/backups).
:::

## 1. Write the configuration

Create a bot with [@BotFather](https://t.me/BotFather) in Telegram, and copy its token.
Then, in a new folder, write `alertfold.toml`:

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

The secrets are not in that file. They go in `.env`, next to it:

```sh
# .env
ALERTFOLD_WEB_PASSWORD=a-long-password
ALERTFOLD_SCRIPTS_TOKEN=the-output-of-openssl-rand-hex-32
ALERTFOLD_TELEGRAM_TOKEN=what-BotFather-gave-you
```

## 2. Start it

```yaml
# compose.yaml
services:
  alertfold:
    image: ghcr.io/alertfold/alertfold:0.0.1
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

```sh
docker compose run --rm alertfold check --config /etc/alertfold/alertfold.toml
docker compose up -d
docker compose logs alertfold
```

The first command reads the configuration and its secrets, and says what is wrong.

## 3. Connect your chat

The log shows two links: one for a private chat and one for a group. Open the first one
and press **Start**. The topics appear by themselves, and a button sends you a test.
Each link works once.

## 4. Send an alert

With the token of the `scripts` source:

```sh
curl http://127.0.0.1:8080/api/v1/events \
  -H "Authorization: Bearer $ALERTFOLD_SCRIPTS_TOKEN" \
  -d '{"status": "firing", "key": "backup/db-1", "nature": "task",
       "severity": "warning", "title": "Backup of db-1 failed"}'
```

The message arrives in Tasks. Send the same `key` with `"status": "resolved"`, and that
message changes to say that it is over.

## What to do next

- [Connect your tools](/docs/sources): Alertmanager, Gatus, GitHub and others.
- [Choose what goes where](/docs/routes).
- [Protect it](/docs/hardening): Alertfold speaks plain HTTP, so put a reverse proxy with
  TLS in front of it before anybody else can reach it.
- [Have something outside watch it](/docs/watching).
