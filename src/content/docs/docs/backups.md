---
title: Backups and updates
description: What to keep a copy of, and how to change to another version.
---

## What to keep

- **`alertfold.toml`**, which has no secrets, so it can be in Git.
- **The secrets**, wherever you keep yours.
- **The database.** It has the alerts, who silenced what, and which Telegram chats are
  connected. Without it Alertfold works, but you have to connect the chats again.

## Copy the database

It is a SQLite file, and its latest changes may be in another one next to it. Do not copy only
`alertfold.db` while Alertfold is running. With `sqlite3` it can be running:

```sh
sqlite3 alertfold.db ".backup alertfold-copy.db"
```

With Docker, stop it for a moment and copy the folder:

```sh
docker compose stop alertfold
docker cp alertfold:/data ./alertfold-data
docker compose start alertfold
```

What your tools send while it is stopped does not arrive. Many try again, but not all: GitHub,
for example, does not.

## Update

1. Read what changed, and copy the database.
2. Change the version in `compose.yaml`.
3. Check the configuration with the new version, and start it:

```sh
docker compose pull
docker compose run --rm alertfold check --config /etc/alertfold/alertfold.toml
docker compose up -d
```

The first time that a new version starts, it changes the database if it has to. **An older version
does not open a database that a newer one changed.** To go back, restore your copy as well.
