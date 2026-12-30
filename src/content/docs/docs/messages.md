---
title: "Message templates"
description: "Customize the content of the messages."
sidebar:
  order: 6
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

Every channel sends a default message. To write your own, set `template` in the table of
the channel, or `templates.NATURE` for a specific nature:

```toml
[destinations.telegram]
token = { env = "ALERTFOLD_TELEGRAM_TOKEN" }
template = '''
{{ icon }} <b>{{ title }}</b>
{% if duration %}Fixed after {{ duration }}{% else %}{{ summary }}{% endif %}
{% if labels.team %}👥 {{ labels.team }}{% endif %}'''
templates.update = "{{ icon }} {{ title }}"
```

Use the playground of the web interface to write one: it starts with the default template
of the channel, shows the result and sends a test.

Templates use [Jinja syntax](https://docs.rs/minijinja/latest/minijinja/syntax/) and a few
HTML tags, which Alertfold converts to the format of each channel. Values from the alert
are escaped automatically, so an alert can't add formatting. It can't mention anyone
either, except in Telegram, which turns any `@name` into a mention.

## Channels

| Channel | Tags | Notes |
|---|---|---|
| Telegram | [Those that Telegram supports](https://core.telegram.org/bots/api#html-style) | Up to 4,096 characters |
| Slack | `<b>`, `<i>`, `<s>`, `<code>`, `<a href="">` | Up to 3,500 characters |
| Discord | `<b>`, `<i>`, `<u>`, `<s>`, `<code>`, `<pre>`, `<blockquote>`, `<tg-spoiler>`, `<a href="">`, `<footer>` | The first line is the text above the card, which notifications show. Up to 4,096 characters in the card. `<footer>` goes at the end |
| ntfy | None | The first line is the title. Up to 4,096 bytes |
| Gotify | None | The first line is the title |
| Email | Text, list and table tags, with `style` | See [email](#email) |
| Webhook | JSON | See [webhook](#webhook) |

Write a literal `<` as `&lt;`, except in a webhook template. Markdown isn't interpreted:
in Discord and Slack, `**text**` is shown as it is written.

Links have to start with `https://` or `http://`, except in Telegram. If the address is
empty, such as a label that the alert doesn't have, only the text of the link is shown.
Use `urlencode` for the values inside an address:
`https://example.com/?q={{ title|urlencode }}`.

If a message is too long, Alertfold removes links and then shortens `summary` until it
fits.

## Variables

| Variable | Description |
|---|---|
| `id` | Alert ID |
| `icon`, `title`, `summary` | Content of the alert |
| `state`, `color` | Status in words, such as `🔴 Critical` or `✅ Resolved after 5m`, and its color, such as `#cf222e` |
| `service`, `source` | Affected service, and the source that sent the alert |
| `nature` | `outage`, `degradation`, `security`, `vulnerability`, `update` or `task` |
| `severity` | `critical`, `warning` or `info` |
| `status` | `open`, `resolved` or `notice` |
| `count` | Number of times the alert was reported |
| `labels.NAME` | Value of a label |
| `links` | List of links, each with a `title` and a `url` |
| `about` | List of [what the alert is about](/docs/sources/about), each with a `kind` and a `value` |
| `first_seen`, `last_seen`, `resolved_at` | Timestamps. `{{ first_seen\|time }}` writes `Jan 2, 15:04 UTC`, and `{{ first_seen\|time('%Y-%m-%d') }}` uses [another format](https://docs.rs/jiff/latest/jiff/fmt/strtime/index.html) |
| `duration` | How long the alert was open. Only set once it is resolved |
| `recurrence` | Which time in a row it is, such as `3rd time in 20m`. Only set if it came back within 30 minutes |
| `still_open` | How long the alert has been open, such as `Still open after 4h 0m`. Only set when the message is sent again because the alert is still open. See [grouping](/docs/grouping) |
| `continuation` | How the alert came back within 30 minutes of being resolved, such as `Escalated: it came back as critical`. `duration` and `quiet` aren't set then |
| `returned_as` | The severity it came back with |
| `episode`, `recurring_since` | The same as a number, and when the first of those times began |
| `quiet` | How long the source hadn't reported the alert, if it was closed because of that |
| `acknowledged_by` | Who acknowledged the alert |
| `silenced.by`, `silenced.until` | Who silenced the alert, and until when. Without `until`, it is silenced until it ends |

In Telegram, acknowledgements and silences are added below the message and aren't part of
the template.

## Email

`template` is the content of the email, and `subject` and `subjects.NATURE` are its
subject, which has no tags:

```toml
[destinations.email]
subject = "[{{ nature }}] {{ title }}"
template = '''
<h2 style="color:{{ color }}">{{ title }}</h2>
<p>{{ summary }}</p>
<p><small>{{ state }} · {{ source }}</small></p>'''
```

- The supported tags are `<a>`, `<b>`, `<strong>`, `<i>`, `<em>`, `<u>`, `<s>`, `<del>`,
  `<small>`, `<code>`, `<pre>`, `<blockquote>`, `<br>`, `<hr>`, `<p>`, `<div>`, `<span>`,
  `<h1>` to `<h3>`, `<ul>`, `<ol>`, `<li>` and those of a table. Images and scripts aren't
  supported, nor a `style` that loads something, such as `url()`.
- Without tags such as `<p>` or `<div>`, the line breaks of the template are kept.
- The plain text version of the email is made from the template.
- Keep the same subject while an alert changes. Some email clients start another
  conversation when it does. `Re: ` is added when the alert is resolved.

## Webhook

The template of a webhook makes the JSON that is sent. Each value is written as JSON,
including its quotes, so don't add your own. Join texts inside the braces with `~`:

```toml
[destinations.webhook]
url = "https://chat.example.com/hooks/alerts"
template = '''
{"text": {{ icon ~ " " ~ title }}, "team": {{ labels.team }}, "links": {{ links }}}'''
```

A value that the alert doesn't have is `null`. If the webhook has a `secret`, the result
is signed as usual.

## Errors

Alertfold doesn't start if a template has a syntax error or an unknown variable.
`alertfold check` also tries each template with alerts that are open, resolved, recurring
or have only a title, and reports the ones that fail or use something that no alert has,
such as `links[0].address`.

To keep every template fast, `namespace`, `dict`, and the filters `batch`, `chain`,
`groupby`, `slice` and `zip` aren't available, and a template can't build long lists.

If a template fails for an alert, or Telegram, Slack or Discord rejects the result,
Alertfold sends the alert with the default message and shows the error in the web
interface.
