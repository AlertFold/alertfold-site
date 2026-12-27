---
title: "Your own messages"
description: "Change what the messages say, with templates."
sidebar:
  order: 6
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

A Telegram destination can have a `template`, and another one for some natures:

```toml
[destinations.telegram]
token = { env = "ALERTFOLD_TELEGRAM_TOKEN" }
template = '''
{{ icon }} <b>{{ title }}</b>
{% if duration %}Fixed after {{ duration }}{% else %}{{ summary }}{% endif %}
{% if labels.team %}👥 {{ labels.team }}{% endif %}'''
templates.update = "{{ icon }} {{ title }}"
```

- **Variables:** `icon`, `title`, `summary`, `service`, `source`, `nature`,
  `severity` (`critical`, `warning`, `info`), `status` (`open`, `resolved`,
  `notice`), `duration` once resolved, `quiet` if it was closed without news of
  it, `count`, `labels.NAME`, `links` (each with
  `title` and `url`), `first_seen`, `last_seen`, `resolved_at` and `id`. Who is
  on it and the silence are added below.
- **Syntax:** the one of [Jinja](https://docs.rs/minijinja/latest/minijinja/syntax/),
  with [the HTML that Telegram takes](https://core.telegram.org/bots/api#html-style).
  What comes from the alert is escaped.
- **Mistakes:** `alertfold check` finds wrong syntax and variables that do not
  exist. If a message still cannot be made or Telegram refuses it, the alert goes
  out with the standard one, and the page says why.
