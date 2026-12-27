---
title: All the settings
description: Everything that alertfold.toml can have, with its default.
---

Alertfold reads `alertfold.toml` when it starts, or the file that `--config` says. A setting
that does not exist is an error, so a typing mistake is never ignored. After a change, check
it and start Alertfold again:

```sh
alertfold check --config alertfold.toml
```

## Secrets

A secret is never written in the file. You say where it is:

```toml
token = { env = "ALERTFOLD_GATUS_TOKEN" }        # a variable
token = { file = "/run/secrets/gatus_token" }    # a file
```

## General

These go at the top, before any `[section]`.

| Setting | Default | |
|---|---|---|
| `listen` | `"127.0.0.1:8080"` | In a container, `"0.0.0.0:8080"` |
| `database` | `"alertfold.db"` | The file with the alerts. In the container, `"/data/alertfold.db"` |
| `retention_days` | `90` | Alerts that ended before this are deleted |

## `[web]`

It needs `password` or `no_password = true`.

| Setting | Default | |
|---|---|---|
| `password` | | A secret, to open the page |
| `no_password` | `false` | `true` if [something else protects it](/docs/hardening) |
| `username` | `"admin"` | |
| `url` | | Where you open the page. With it, each message links to its alert |
| `user_header` | | The header where your proxy says who it is |

## `[[sources]]`

| Setting | Default | |
|---|---|---|
| `name` | | Letters, digits, `-` and `_` |
| `kind` | | `events`, `alertmanager`, `gatus`, `diun`, `trivy`, `crowdsec`, `fail2ban`, `beszel` or `github` |
| `token` | | A secret of 16 characters or more, different for each source |
| `nature` | depends on the kind | For alerts that do not say theirs |
| `allowed_natures` | all | The only ones that it may send. Only for `events` |
| `allowed_destinations` | all | The only ones that its alerts may reach |
| `stale_after_hours` | | Closes what the source [has not repeated](/docs/sources/alertmanager) for this long |
| `metrics_url` | | Only for [`crowdsec`](/docs/sources/crowdsec) |

## `[[destinations]]`

Each one has a `name`, exactly one of the channels below, and
[`grouping`](/docs/grouping) if you want it.

### `[destinations.telegram]`

| Setting | Default | |
|---|---|---|
| `token` | | A secret: the one of the bot |
| `chat_id` | | Without it, Alertfold shows a link to connect the chat |
| `create_topics` | `true` | A topic for each nature |
| `topics` | | Topics that already exist, such as `{ outage = 12 }` |
| `sound_from` | `"critical"` | Anything less severe arrives without a sound |
| `buttons` | `true` without `chat_id` | To take an alert or silence it |
| `webhook_url` | | The public address of Alertfold, for Telegram to call it |
| `template`, `templates.NATURE` | | [What the messages say](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | The same, for [shared messages](/docs/grouping) |

### `[destinations.ntfy]`

| Setting | Default | |
|---|---|---|
| `topic` | | Up to 64 letters, digits, `-` and `_` |
| `topics.NATURE` | | Another topic for some natures |
| `url` | `"https://ntfy.sh"` | |
| `token` | | A secret, if the server asks for one |
| `updates` | `true` | `false` for an iPhone, which cannot change a notification |

### `[destinations.email]`

It needs `[destinations.email.smtp]` or `[destinations.email.resend]`.

| Setting | Default | |
|---|---|---|
| `from` | | `"alerts@example.com"` or `"Alertfold <alerts@example.com>"` |
| `to`, `cc`, `bcc` | | Lists, with 1 to 50 addresses in all |
| `reply_to` | | Who gets the answers |
| `natures.NATURE` | | Any of the above, different for a nature |
| `smtp.host` | | |
| `smtp.security` | `"starttls"` | `"tls"`, or `"none"` for a server nearby and without a password |
| `smtp.port` | 587, 465 or 25 | It depends on `security` |
| `smtp.username`, `smtp.password` | | Both or neither. The password is a secret |
| `resend.api_key` | | A secret |

### `[destinations.webhook]`

| Setting | Default | |
|---|---|---|
| `url` | | |
| `secret` | | A secret, to [sign what is sent](/docs/channels/webhook) |

## `[[routes]]`

They have [a page of their own](/docs/routes).

## Commands

| | |
|---|---|
| `alertfold` | Starts it |
| `alertfold check` | Reads the configuration and its secrets, and starts nothing |
| `alertfold unlink NAME` | Forgets the Telegram chat of a destination, to connect another |

All of them take `--config FILE`. The variable `RUST_LOG=debug` makes the log say more.
