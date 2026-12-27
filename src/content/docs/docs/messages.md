---
title: "Message templates"
description: "Customize the content of Telegram messages."
sidebar:
  order: 6
---

<!-- From Alertfold 108412a3faa5, by scripts/docs.mjs. Change it there. -->

Telegram messages can be customized with `template`, or with `templates.NATURE` for a
specific nature:

```toml
[destinations.telegram]
token = { env = "ALERTFOLD_TELEGRAM_TOKEN" }
template = '''
{{ icon }} <b>{{ title }}</b>
{% if duration %}Fixed after {{ duration }}{% else %}{{ summary }}{% endif %}
{% if labels.team %}👥 {{ labels.team }}{% endif %}'''
templates.update = "{{ icon }} {{ title }}"
```

Templates use [Jinja syntax](https://docs.rs/minijinja/latest/minijinja/syntax/) and the
[HTML tags supported by Telegram](https://core.telegram.org/bots/api#html-style). Values
from the alert are escaped automatically.

| Variable | Description |
|---|---|
| `id` | Alert ID |
| `icon`, `title`, `summary` | Content of the alert |
| `service`, `source` | Affected service, and the source that sent the alert |
| `nature` | `outage`, `degradation`, `security`, `vulnerability`, `update` or `task` |
| `severity` | `critical`, `warning` or `info` |
| `status` | `open`, `resolved` or `notice` |
| `count` | Number of times the alert was reported |
| `labels.NAME` | Value of a label |
| `links` | List of links, each with a `title` and a `url` |
| `first_seen`, `last_seen`, `resolved_at` | Timestamps |
| `duration` | How long the alert was open. Only set once it is resolved |
| `quiet` | True if the alert was closed because its source stopped reporting it |

Acknowledgements and silences are added below the message and aren't part of the template.

`alertfold check` reports syntax errors and unknown variables. If a template fails to
render, or Telegram rejects the result, Alertfold sends the alert with the default
template and shows the error in the web interface.
