---
title: "Message templates"
description: "Customize the content of the messages."
sidebar:
  order: 6
---

<!-- From Alertfold 4ca1f3d6a4f2, by scripts/docs.mjs. Change it there. -->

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
| `about` | List of [what the alert is about](/docs/sources/about), each with a `kind` and a `value` |
| `first_seen`, `last_seen`, `resolved_at` | Timestamps |
| `duration` | How long the alert was open. Only set once it is resolved |
| `recurrence` | Which time in a row it is, such as `3rd time in 20m`. Only set if it came back within 30 minutes |
| `still_open` | How long the alert has been open, such as `Still open after 4h 0m`. Only set when the message is sent again because the alert is still open. See [grouping](/docs/grouping) |
| `continuation` | How the alert came back within 30 minutes of being resolved, such as `Escalated: it came back as critical`. `duration` and `quiet` aren't set then |
| `returned_as` | The severity it came back with |
| `episode`, `recurring_since` | The same as a number, and when the first of those times began |
| `quiet` | True if the alert was closed because its source stopped reporting it |

Acknowledgements and silences are added below the message and aren't part of the template.

`alertfold check` reports syntax errors and unknown variables. If a template fails to
render, or Telegram rejects the result, Alertfold sends the alert with the default
template and shows the error in the web interface.
