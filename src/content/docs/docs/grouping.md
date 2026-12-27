---
title: "Many alerts at once"
description: "Alerts that come together can share one message."
sidebar:
  order: 5
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

When a server goes down, everything on it complains. With `grouping`, the alerts of
a destination that come together share a message:

```toml
[destinations.grouping]
```

> 🔴 **Outages: 2 open, 1 resolved**\
> 🔴 Database is down · db ✋ Ana\
> 🟠 Shop is slow · shop\
> ✅ Login is failing · login

The first one is sent at once, as always. The next ones are added to its message,
which changes as they end. If a critical one joins, the message is sent again, with
its sound, and the one before is deleted. Alerts of different natures never share
one, and the page still has each alert on its own.

Everything can be changed. These are the defaults:

| | Default | |
|---|---|---|
| `enabled` | `true` | `false` to turn it off, or to turn it on only for some natures |
| `by` | `[]` | What they need in common, besides the nature: `"source"`, `"service"`, `"severity"` or `"labels.NAME"` |
| `window_seconds` | `120` | An alert joins if the last one did less than this ago |
| `max_minutes` | `15` | After this, a new alert starts another message |
| `max_alerts` | `50` | The same, when it has this many |
| `wait_seconds` | `0` | How long the first one waits for others, to send them together. One from `tell_from` does not wait |
| `update_seconds` | `10`, or `60` for email and for ntfy without `updates` | The message changes at most this often. A button changes it at once |
| `tell_from` | `"critical"` | An alert this severe that joins has the message sent again. `"warning"`, `"info"` or `"never"` |
| `alone_from` | `"never"` | An alert this severe has a message of its own |
| `list` | `15` | How many it names, if they fit. The rest are counted |

Any of them can be different for a nature:

```toml
[destinations.grouping]
by = ["labels.cluster"]
[destinations.grouping.natures.security]
enabled = false                     # each one matters
[destinations.grouping.natures.update]
wait_seconds = 300                  # no hurry
max_minutes = 720
window_seconds = 43200
```

- An alert that gets worse, or whose silence is over, always has the message sent
  again.
- The buttons are for all the open alerts of the message.
- An email cannot change, so there is another one, in the same conversation, when
  something new comes or ends. Raise `update_seconds` to get fewer.
- What could not be sent for a while, as when the network is down, goes together
  when it is back.
- A webhook has no `grouping`: it gets each alert.

In Telegram, `group_template` says what these messages look like, and
`group_templates.NATURE` for some natures. They are written as
[the others](/docs/messages), with `icon`, `title` (such as "Outages"),
`nature`, `state` ("2 open, 1 resolved"), `total`, `open`, `resolved`, `more` (how
many are not named) and `alerts`. Each of these has the variables of an alert, and
the `url` of its page:

```toml
[destinations.telegram]
group_template = '''
{{ icon }} <b>{{ title }}</b> ({{ total }})
{% for alert in alerts %}{{ alert.icon }} {{ alert.title }}
{% endfor %}{% if more %}+{{ more }}{% endif %}'''
```
