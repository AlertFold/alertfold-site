---
title: Backup and upgrade
description: Back up the database and upgrade to a new version.
---

## What to back up

- `alertfold.toml`. It doesn't contain secrets, so you can keep it in version control.
- Your secrets, such as the `.env` file. Store them separately.
- The database. It contains the alert history, active silences and connected Telegram chats.
  If you lose it, you need to connect the chats again.

## Backing up the database

Alertfold uses SQLite, which can keep recent changes in a separate file next to the database.
Copying only `alertfold.db` while Alertfold is running can produce an incomplete backup. Use
the `sqlite3` command instead:

```sh
sqlite3 alertfold.db ".backup alertfold-backup.db"
```

With Docker, you can also stop the container and copy the data directory:

```sh
docker compose stop alertfold
docker cp alertfold:/data ./alertfold-data
docker compose start alertfold
```

Alertfold can't receive alerts while it is stopped. Many tools retry failed requests, but
some, such as GitHub, don't.

## Upgrading

1. Read the release notes and back up the database.
2. Update the image version in `compose.yaml`.
3. Validate the configuration with the new version and restart:

   ```sh
   docker compose pull
   docker compose run --rm alertfold check --config /etc/alertfold/alertfold.toml
   docker compose up -d
   ```

Database migrations run automatically at startup.

:::caution
Older versions can't open a database that has been migrated by a newer one. To downgrade,
restore the backup you made before upgrading.
:::
