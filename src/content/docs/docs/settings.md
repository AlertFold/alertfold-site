---
title: Configuration reference
description: All the settings in alertfold.toml and their defaults.
---

Alertfold reads its configuration from `alertfold.toml` in the working directory, or from the
file passed with `--config`. Unknown settings are treated as errors, so typos don't go
unnoticed.

The file is only read at startup. After a change, validate it and restart Alertfold:

```sh
alertfold check --config alertfold.toml
```

## Secrets

Secrets can't be written directly in the configuration file. Reference an environment
variable or a file instead:

```toml
token = { env = "ALERTFOLD_GATUS_TOKEN" }
token = { file = "/run/secrets/gatus_token" }
```

## General

These settings go at the top of the file, before any section.

| Setting | Default | Description |
|---|---|---|
| `listen` | `"127.0.0.1:8080"` | Address and port to listen on. Use `"0.0.0.0:8080"` in a container |
| `database` | `"alertfold.db"` | Path to the SQLite database. Use `"/data/alertfold.db"` in the container |
| `retention_days` | `90` | Days to keep resolved alerts and notices. The minimum is 1 |

## `[web]`

Either `password` or `no_password = true` is required.

| Setting | Default | Description |
|---|---|---|
| `password` | | Secret. Password for the web interface, with at least 16 characters |
| `no_password` | `false` | Disables the password. Only use it if [something else protects the web interface](/docs/hardening) |
| `username` | `"admin"` | Username for the web interface |
| `url` | | Public URL of Alertfold, used to link messages to their alerts |
| `user_header` | | Header in which your reverse proxy sends the username |

### `[web.pages]`

| Setting | Default | Description |
|---|---|---|
| `websites` | `true` | Shows the [Websites](/docs/page#websites) page if a source has a `[sources.read]` section. With `false`, Alertfold doesn't read them either |
| `certificate_warning` | `"14d"` | Shows a certificate as a problem when it ends sooner than this |

## `[[sources]]`

| Setting | Default | Description |
|---|---|---|
| `name` | Required | Letters, digits, `-` and `_` |
| `kind` | Required | `events`, `jobs`, `alertmanager`, `gatus`, `uptimekuma`, `beszel`, `healthchecks`, `github`, `trivy`, `diun`, `watchtower`, `crowdsec`, `fail2ban`, `tls`, `proxmox` or `pbs` |
| `token` | Required | Secret. At least 32 characters, unique for each source |
| `nature` | Depends on `kind` | Nature of alerts that don't specify one, or overrides the built-in mapping on sources that have no `nature` field |
| `allowed_natures` | All | Natures the source can send. Only for `events` |
| `success_notices` | `false` | Also sends a `task` / `info` notice when a recurring job succeeds. Only for `proxmox` and `pbs` |
| `allowed_destinations` | All | Destinations the source's alerts can reach |
| `stale_after_hours` | | Closes alerts the source [has stopped reporting](/docs/sources/alertmanager#stale-alerts). Not available for `jobs` |
| `metrics_url` | | Prometheus endpoint of [CrowdSec](/docs/sources/crowdsec#health-metrics). Only for `crowdsec` |

### `[sources.read]`

Reads the checks of [Gatus](/docs/sources/gatus#reading-its-checks) for the Websites page. Only for
`gatus`.

| Setting | Default | Description |
|---|---|---|
| `url` | | Address of Gatus, as Alertfold reaches it. Either `url` or `urls` is required |
| `urls` | | Addresses of several copies of the same Gatus |
| `copies` | `"one"` | `"dns"` if the name in `url` has an address for each copy |
| `place` | Name of the source | Where it checks from |
| `every` | `"60s"` | How often to read it, from `"10s"` to `"60m"` |
| `username`, `password` | | Credentials. Set both or neither. The password is a secret |
| `allow_http` | `false` | Allows sending the password to an `http://` address |
| `open` | | Address of Gatus for people, linked from the page |

### `[[sources.jobs]]`

Required for sources of kind [`jobs`](/docs/sources/jobs), with one block for each job.

| Setting | Default | Description |
|---|---|---|
| `name` | Required | Name the job uses to report |
| `max_silence` | Required | Maximum time between reports, such as `"90m"`, `"26h"` or `"8d"` |
| `severity` | `"warning"` | Severity of the alert when the job fails or is overdue |
| `server` | | Server the job runs on, to [relate its alerts](/docs/sources/about) to others about that server |

## `[[destinations]]`

Each destination needs a `name` and exactly one of the sections below. All of them except
webhooks support [`grouping`](/docs/grouping).

Settings that end in `NATURE` accept any nature, for example `topics.security`.

:::caution
If Alertfold starts and a destination is missing from the file or has been renamed, its pending
notifications and saved settings, including the connected Telegram chat, are permanently deleted.
The alert history is kept.

When you change where a destination sends its alerts, for example to a different `chat_id`, give it
a new name.
:::

### `[destinations.telegram]`

| Setting | Default | Description |
|---|---|---|
| `token` | Required | Secret. Bot token |
| `chat_id` | | ID of the chat. If it isn't set, Alertfold generates a link to connect one |
| `create_topics` | `true` | Creates a topic for each nature |
| `topics.NATURE` | | ID of an existing topic |
| `sound_from` | `"critical"` | Minimum severity that makes a sound |
| `buttons` | `true` without `chat_id` | Adds buttons to acknowledge and silence alerts |
| `webhook_url` | | Public URL of Alertfold. Receives Telegram updates through a webhook instead of polling |
| `template`, `templates.NATURE` | | [Message templates](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | [Group templates](/docs/grouping#group-templates) |

### `[destinations.slack]`

| Setting | Default | Description |
|---|---|---|
| `token` | Required | Secret. Bot token, starting with `xoxb-` |
| `channel` | Required | Channel ID or name |
| `channels.NATURE` | | Channel for a specific nature |
| `template`, `templates.NATURE` | | [Message templates](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | [Group templates](/docs/grouping#group-templates) |

### `[destinations.discord]`

| Setting | Default | Description |
|---|---|---|
| `webhook_url` | Required | Secret. URL of the channel's webhook |
| `threads.NATURE` | | ID of an existing thread |
| `sound_from` | `"critical"` | Minimum severity that makes a sound |
| `template`, `templates.NATURE` | | [Message templates](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | [Group templates](/docs/grouping#group-templates) |

### `[destinations.ntfy]`

| Setting | Default | Description |
|---|---|---|
| `topic` | Required | Up to 64 letters, digits, `-` and `_` |
| `topics.NATURE` | | Topic for a specific nature |
| `url` | `"https://ntfy.sh"` | URL of the ntfy server |
| `token` | | Secret. Access token, if the server requires one |
| `updates` | `true` | Updates existing notifications. Set it to `false` for iPhone |
| `template`, `templates.NATURE` | | [Message templates](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | [Group templates](/docs/grouping#group-templates) |

### `[destinations.gotify]`

| Setting | Default | Description |
|---|---|---|
| `url` | Required | URL of the Gotify server |
| `token` | Required | Secret. Token of an application, not of a client |
| `tokens.NATURE` | | Secret. Token of another application for a specific nature |
| `template`, `templates.NATURE` | | [Message templates](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | [Group templates](/docs/grouping#group-templates) |

### `[destinations.email]`

Requires either an `smtp` or a `resend` section.

| Setting | Default | Description |
|---|---|---|
| `from` | Required | `"alerts@example.com"` or `"Alertfold <alerts@example.com>"` |
| `to`, `cc`, `bcc` | | Lists of recipients, with 1 to 50 addresses in total |
| `reply_to` | | List of addresses that receive replies |
| `natures.NATURE` | | Overrides any of the settings above for a specific nature |
| `smtp.host` | Required | Hostname of the SMTP server |
| `smtp.security` | `"starttls"` | `"starttls"`, `"tls"` or `"none"`. Only use `"none"` with a local server that doesn't require a password |
| `smtp.port` | `587`, `465` or `25` | Depends on `smtp.security` |
| `smtp.username`, `smtp.password` | | Credentials. Set both or neither. The password is a secret |
| `resend.api_key` | Required | Secret. Resend API key |
| `subject`, `subjects.NATURE` | | [Template of the subject](/docs/messages#email) |
| `template`, `templates.NATURE` | | [Message templates](/docs/messages) |
| `group_template`, `group_templates.NATURE` | | [Group templates](/docs/grouping#group-templates) |

### `[destinations.webhook]`

| Setting | Default | Description |
|---|---|---|
| `url` | Required | URL that receives the alerts |
| `secret` | | Secret. Key used to [sign requests](/docs/channels/webhook#verifying-the-signature), with at least 32 characters |
| `template`, `templates.NATURE` | | [Template of the JSON](/docs/messages#webhook) |

## `[[routes]]`

See [Routing](/docs/routes).

## `[[servers]]`

Other names of a server, used to [relate alerts](/docs/sources/about#names-of-servers) from
different tools.

| Setting | Default | Description |
|---|---|---|
| `name` | Required | Name of the server |
| `aliases` | | Other names or addresses that tools use for it |
| `sites` | | Domains of the websites that only run on this server |

## `[[places]]`

Server locations for the [CrowdSec attack map](/docs/sources/crowdsec#server-locations).

| Setting | Default | Description |
|---|---|---|
| `name` | Required | Name of the location |
| `latitude`, `longitude` | Required | Coordinates in decimal degrees |
| `servers` | Required | Names of the servers at this location |

## Command line

| Command | Description |
|---|---|
| `alertfold` | Starts the server |
| `alertfold check` | Validates the configuration and its secrets without starting the server |
| `alertfold demo` | Runs with invented alerts. It needs no configuration and sends nothing |
| `alertfold unlink NAME` | Disconnects the Telegram chat of a destination so that you can connect another one |

All commands except `demo` accept `--config FILE`. To enable debug logging, set the environment variable
`RUST_LOG=debug`.
