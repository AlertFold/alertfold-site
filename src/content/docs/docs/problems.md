---
title: If something does not work
description: What to look at first, and what the usual problems mean.
---

Start with these three:

- `alertfold check` says what is wrong in the configuration.
- The page shows which source or destination does not work, and why.
- The log has a line for each delivery that failed: `docker compose logs alertfold`.

## It does not start

**"secret in variable … "**: the variable is not there or is empty. With Docker, it has to be in
`.env`, and `compose.yaml` needs `env_file: .env`.

**"unknown field"**: a setting is misspelled or in another section. In TOML, everything after
`[web]` belongs to it until the next section, so `listen` and `database` go at the top.

**It cannot open the database**: the container does not run as root. A Docker volume works as it is.
A folder of your own has to belong to its user:

```sh
sudo chown 65532:65532 ./data
```

## I cannot open the page

In a container, `listen` has to be `"0.0.0.0:8080"`. With `127.0.0.1` only the container itself
can reach it.

## My tool gets an error

| Answer | What to look at |
|---|---|
| 401 | The token is not the one of any source. The header is `Authorization: Bearer the-token` |
| 403 | The source has `allowed_natures`, and this one is not there |
| 413 | It is over 16 MB |
| 422 | It is not what that `kind` sends. The answer says why |

## It answers 202, but no message comes

- Look for the alert in the page. If it is there, look at which destinations it has: maybe no
  [route](/docs/routes) matches it.
- If it was already open, this is a repeat: it is counted, and there is no new message.
- If somebody silenced it, it only tells if it gets worse.
- In Telegram, only critical alerts have a sound. See `sound_from` in
  [the settings](/docs/settings#destinationstelegram).

## An alert never ends

The source did not say that it was over. With Alertmanager, that happens if it is muted when
it ends: see [`stale_after_hours`](/docs/sources/alertmanager). With your own scripts, send
`resolved` with exactly the same `key`.

## Telegram

**The link does not work**: each one works once. To get another, run
`docker compose exec alertfold alertfold unlink NAME --config /etc/alertfold/alertfold.toml`.

**A group has no topics**: turn on Topics in the group, and make the bot an administrator that can
manage them. Until then, everything goes to General.

**The buttons do nothing**: another program is reading the same bot. Use one only for Alertfold.
