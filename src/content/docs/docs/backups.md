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

If the new version changes the database, Alertfold updates it at startup. You can skip versions.

:::caution[Upgrading from 0.0.3 or earlier]
- If you have your own Telegram templates, validate the configuration before you restart. Some
  functions and filters [aren't available](/docs/messages#errors) any more, and Alertfold doesn't
  start with a template that uses them.
- A destination with `grouping` gets one message a day about blocked attacks, instead of one for each.
  To hear of each one, set [`attacks = "each"`](/docs/grouping#attacks).
- If you take a destination out of `allowed_destinations`, it hears nothing more of the alerts of that
  source, not even of those that were open.
- What `/api/v1/crowdsec` answered is now in `/api/v1/attacks`, together with the bans of fail2ban.
:::

:::caution[Upgrading from 0.0.2 or earlier]
Alertfold no longer starts if the token of a source or the `secret` of a webhook has fewer than
32 characters, or the web `password` fewer than 16. Before you upgrade, replace the short ones in
Alertfold and in the tools that use them.
:::

Before updating the database, Alertfold saves a copy next to it, such as
`alertfold.db.schema-5`. There must be enough free space for it. If the copy or the update fails,
Alertfold reports the error and doesn't start, and the database stays as it was.

Alertfold never deletes these copies. Delete them when you no longer need them.

## Downgrading

An older version can't open an updated database. To go back:

1. Stop Alertfold.
2. Move `alertfold.db` to another folder, together with `alertfold.db-wal` and
   `alertfold.db-shm` if they exist. The last changes may only be in those files.
3. Copy `alertfold.db.schema-5`, or the copy you have, to `alertfold.db`. Keep the original.
4. Start the older version and check that your alerts are there.

Keep the database you moved until you have checked it. The older version doesn't have anything
that happened after the upgrade.
