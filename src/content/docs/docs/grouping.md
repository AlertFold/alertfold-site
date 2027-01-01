---
title: "Grouping alerts"
description: "Combine alerts that arrive close together into one message."
sidebar:
  order: 5
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

When a server goes down, everything that runs on it starts to fail. Enable `grouping` on
a destination to combine alerts that arrive close together into one message:

```toml
[destinations.grouping]
```

> 🔴 **Outages: 2 open, 1 resolved**\
> 🔴 Database is down · db ✋ Ana\
> 🟠 Shop is slow · shop\
> ✅ Login is failing · login

The first alert is sent immediately. Later alerts are added to the same message, which is
updated as they are resolved. If a critical alert joins the group, Alertfold sends the
message again to trigger a notification and deletes the previous one.

That one line is enough for most people. To hear more or less, choose a [preset](#presets).
There are also [examples](#examples) to copy, a table of [all the options](#options), and what to
look at [if something isn't as you expect](#troubleshooting).

Grouping is set for each destination, and is off by default. The web interface always lists
every alert separately, whatever you hear about it.

## Presets

`preset` sets how much noise a destination makes. You don't need to change anything else:

```toml
[destinations.grouping]
preset = "quiet"
```

| Preset | Choose it for | What it does |
|---|---|---|
| `"loud"` | A channel that somebody is always looking at | Notifies you of every warning that joins and every time an alert comes back. Reminds you of open warnings too |
| `"balanced"` | Most cases. It is the default | Notifies you of what is new or critical. Adds other warnings silently |
| `"quiet"` | A phone, email, or checks that often fail for a few seconds | Waits a minute for others, and leaves out the alerts that [end before that](#brief-alerts). Insists less |

This is what you receive with each one when a server goes down:

![loud notifies you of each of the three alerts. balanced notifies you of the first one and of the critical one. quiet waits 40 seconds and notifies you once, with the three alerts. All of them update the message silently when the alerts are resolved.](/docs/images/grouping-server-down.svg)

And how many times you are notified in other cases, where messages can be edited:

| What happens | `"loud"` | `"balanced"` | `"quiet"` |
|---|---|---|---|
| A warning lasts 30 seconds | 1 | 1 | 0 |
| A critical alert lasts 30 seconds | 1 | 1 | 1 |
| 12 warnings open, one every 20 seconds | 12 | 2 | 2 |
| A warning comes back every 5 minutes, 8 times | 8 | 3 | 2 |
| Nobody acknowledges a critical alert for 24 hours | 5 | 4 | 3 |

With all of them, you are notified when an alert gets worse, keeps coming back or spreads, and
a critical alert that is still open doesn't wait for `wait_seconds`. A critical alert that ended
before it could be sent waits like the others, but you are always told about it. The only
exception is [`wait_for_server`](#when-a-server-is-down), if you turn it on.

A critical alert doesn't wait for `update_seconds` either. If the group already told you about
another critical alert, it waits until a minute after the last notification, so that many of them
don't send a message each.

## How it works

### Which alerts share a message

An alert joins the last message of the destination if all of this is true:

- It has the same nature: outages, degradation, security, vulnerabilities, updates and tasks
  never mix.
- It has the same values in the fields of [`by`](#choosing-what-to-group-by), if you set it.
- The last alert joined less than `window_seconds` ago, 2 minutes by default.
- The message is less than `max_minutes` old, 15 minutes by default.
- The message has fewer than `max_alerts` alerts, 50 by default.

If not, it starts a new message. An alert that [comes back](#alerts-that-keep-coming-back)
after it was resolved can return to its old message even if it is too old for others.

`window_seconds` starts again with each alert, so a group stays open while alerts keep coming.
`max_minutes` doesn't, so a long outage doesn't end up in a message that nobody can find
anymore. With the default values:

![Shop, Login and Search open 1m 40s apart and share the first message. Mail opens 2m 40s after Search, which is more than 2 minutes, so it starts a new message.](/docs/images/grouping-window.svg)

A message that hasn't been sent yet, for example because the network is down, takes any alert
that matches, however long it waits.

### When you are notified

Alertfold either **updates the message** where it is, which is silent, or **sends it again** at
the end of the chat and deletes the previous one, which notifies you. By default:

| What happens | Are you notified? | Option |
|---|---|---|
| A critical alert joins | 🔔 Yes | `tell_from` |
| Another alert joins | Silent, if others are still open | `tell_from` |
| Everything was resolved, and another alert joins | 🔔 Yes, it is a new problem | |
| An alert becomes more severe | 🔔 Yes | |
| An alert is resolved or becomes less severe | Silent | |
| The group grows to 5, 15 or 40 open alerts | 🔔 Yes, the problem is spreading | `grow_at` |
| An alert comes back for the 2nd time | 🔔 Yes, if it is critical or no other is open | `tell_from` |
| It comes back for the 3rd time | 🔔 Yes | `quiet_after` |
| It keeps coming back after that | Silent | `quiet_after` |
| A critical alert is open for 1 hour, 4 hours, and each day | 🔔 Yes, if nobody acknowledged it | `remind_after` |
| Somebody acknowledges or silences an alert | Silent | |
| A silence ends and the alert is still open | 🔔 Yes | |

Whether you hear it also depends on the destination. In Telegram and Discord only critical
alerts make a sound by default, and a warning is a new message without one. Set `sound_from` to
change it. ntfy and Gotify use the severity as the priority. On this page, being notified means
that there is a new message.

### Messages that can't be edited

| Destination | Changes |
|---|---|
| Telegram, Slack, Discord | The message is edited |
| ntfy | The notification is updated. With `updates = false`, there is a new one for each change |
| Gotify | There is a new message for each change |
| Email | There is a new email for each change, in the same thread |
| Webhook | Grouping isn't supported. Each alert is sent separately |

Where messages can't be edited, there is another message when alerts join, are resolved or
become less severe, and not only when it would notify you. To send fewer, `update_seconds` is
higher there: `60` by default and `300` with `preset = "quiet"`. Everything that changes in
that time goes in the next message.

## Choosing what to group by

Without `by`, all the alerts of the same nature that arrive close together share a message.
That works well for a few servers. If you have more, two problems at the same time end up in
one message, and `by` keeps them apart.

| Value | Combines | Useful for |
|---|---|---|
| `"server"` | What fails on the same server | Several servers with many services |
| `"site"` | What is wrong with the same website | Several tools that check the same websites |
| `"image"` | Alerts about the same container image | Vulnerabilities and updates |
| `"repository"` | Alerts about the same repository | GitHub |
| `"address"` | Alerts about the same IP address | CrowdSec and fail2ban |
| `"attack"` | Attacks of the same type, such as SSH or Web. See [Attacks](#attacks) | CrowdSec and fail2ban |
| `"source"` | Alerts from the same source | Telling tools apart |
| `"service"` | Alerts with the same service | Tools that already name your services |
| `"severity"` | Alerts of the same severity | Keeping warnings out of critical messages |
| `"labels.NAME"` | Alerts with the same value in a label | Clusters, namespaces, teams or environments |

With several values, all of them must match. This sends one message for each namespace of each
cluster:

```toml
[destinations.grouping]
by = ["labels.cluster", "labels.namespace"]
```

Don't add more than you need. The more values there are, the fewer alerts share a message, and
you are notified more often: each new message is a notification.

## Grouping by what alerts are about

Each tool names things its own way. With `"server"`, `"site"`, `"image"`, `"repository"` or
`"address"`, Alertfold compares [what alerts are about](/docs/sources/about)
instead of a label:

```toml
[destinations.grouping]
by = ["server"]
```

- `by = ["server"]` combines what fails on one server, separately from the others.
- `by = ["site"]` combines the alerts of Gatus and Uptime Kuma about the same website.

An alert gets a message of its own if Alertfold doesn't know what it is about, for
example an outage without a known server. This is different from `"service"` and
`"labels.NAME"`, where all the alerts without the field are grouped together. If the same
alert [keeps coming back](#alerts-that-keep-coming-back), it still uses its own message.

If your tools call the same server in different ways, tell Alertfold its
[other names](/docs/sources/about#names-of-servers), or its alerts won't be grouped together.

## Brief alerts

Some alerts are over in seconds, such as a check that fails once. With `skip_brief`, an alert
that ends before `wait_seconds` is over isn't sent. You can still see it in the web interface.

```toml
[destinations.grouping]
wait_seconds = 60
skip_brief = true
```

For example, with these options:

| What happens | What you receive |
|---|---|
| A warning opens and is resolved 30 seconds later | Nothing |
| A warning opens and is resolved 90 seconds later | A message after 1 minute, updated when it is resolved |
| A critical alert opens and is resolved 30 seconds later | A message immediately, updated when it is resolved |
| A warning lasts 30 seconds, and opens again 5 minutes later for another 30 | Nothing the first time, and a message the second time |

You are always told about:

- critical alerts, and those at or above `tell_from`, even if they became less severe before
  they ended
- alerts that had to be sent and couldn't be, for example during a network outage
- an alert that opens again within 30 minutes, however brief it is each time. After you have
  been told, it is like any other that [keeps coming back](#alerts-that-keep-coming-back),
  even if it goes from one server to another and you group them by `"server"`
- many brief alerts in the same group: as many as the lowest number of `grow_at`, or
  `max_alerts` if it is lower, because something is happening. If `grow_at` is `[]`, there is
  no such limit

If another alert of the group is still open, or lasted longer, the message is sent and lists
the brief ones too. Alerts that `alone_from` sends in a message of their own aren't held, so
they are always sent.

## Alerts that keep coming back

An alert that opens again within 30 minutes of being resolved is the same problem coming
back. Its message says so, instead of listing it again:

> 🟠 **Shop is slow**\
> 🔁 3rd time in 20m

By default, you are notified the first three times. While other alerts of the same message are
open, the first two follow `tell_from`, like any other alert that joins. The last one always
notifies you, whatever `tell_from` says, so that you know that it keeps coming back.

From then on Alertfold only updates the message, until the alert has been calm for 30
minutes. You are still notified if:

- it stays open for 30 minutes and nobody has acknowledged it. If it is silenced by then,
  you are notified when you remove the silence
- it becomes more severe than you have been notified of
- you silenced it and it becomes more severe than what you silenced
- it opened while it was silenced, and the silence expires

If it comes back in a new message, the old one says that it escalated, if it is more severe
now, or that it continued, instead of that it is resolved.

Where messages can't be edited, such as in email, Alertfold sends nothing while the alert
keeps coming back, and tells you that it is resolved after 30 calm minutes.

This is a warning that opens every 5 minutes, and lasts a minute and a half each time:

![A warning opens 8 times. loud notifies you all 8 times. balanced notifies you the first 3 times, and quiet the first 2. After that they update the message silently.](/docs/images/grouping-coming-back.svg)

By email you receive 16 messages with `"loud"`, 6 with `"balanced"` and 3 with `"quiet"`.

Use `quiet_after` or a [preset](#presets) to change the number of times, or set it to `0` to be
notified of all of them. This doesn't apply to alerts that `alone_from` sends in a message of
their own, or to destinations without grouping. Their messages still say how many times it came back.

## Reminders

By default, if a critical alert is still open after 1 hour, 4 hours and 24 hours, and nobody
has acknowledged it, Alertfold sends its message again to notify you. After that it does so
every 24 hours. The message says so:

> 🔴 **Database is down**\
> ⏰ Still open after 4h 0m

![When nobody acknowledges a critical alert, loud notifies you again after 30 minutes, 1 hour, 4 hours and 24 hours, balanced after 1, 4 and 24 hours, and quiet after 4 and 24 hours. All of them continue every 24 hours.](/docs/images/grouping-reminders.svg)

- The time counts from when the alert became critical, or whatever severity it has now.
- A group sends one reminder for all its alerts, when the oldest one that still needs
  reminders is due. The message names first the alerts that it is about.
- Acknowledge the alert to stop its reminders. If you release it, the time counts again from
  that moment, or it joins the next reminder of its group if there is one.
- While it is silenced there are none, and it doesn't change those of other alerts. One that
  was due by then is sent as soon as you remove the silence.
- After any other notification of the same message, the next reminder comes at least 30
  minutes later, unless you remove a silence.

Use `remind_after` to change when they are sent, and `remind_from` to change for which
alerts. Alerts that `alone_from` sends in a message of their own have reminders too.
Destinations without grouping have none.

## When a server is down

If a server goes down, so does all that runs on it, and each tool that checks something there
says so. With `wait_for_server`, you hear that the server is down, and the rest waits:

```toml
[destinations.grouping]
wait_for_server = true
```

- Outages and degradation on that server aren't sent while it is down, **even if they are
  critical**. The other natures are sent as always, and so are the alerts about other servers.
- When the server is back, what runs on it has 5 minutes to start. What is still failing by
  then is sent, and what was resolved isn't.
- If something failed more than a minute before the server and wasn't sent yet, it waits too. But
  it is sent even if it is resolved by then, as the server doesn't explain it.
- Nothing waits for more than 24 hours.
- An alert only waits for the server if this destination was told that it is down, or is about to
  be. If that message can't be sent, or is silenced, the alert doesn't wait for it. What you had
  already received goes on as before.
- If an alert is about several servers, it only waits for them if all of them are down.

The tool that checks the server may be the last one to say that it is down. So with this option,
**any outage or degradation on a server is sent up to a minute later**, also if the server works
and the alert is critical. If nobody says by then that the server is down, it is sent as always,
even if it has already ended. Alerts that don't name a server don't wait.

The web interface lists the alerts that are waiting like any other, also in the
[related ones](/docs/sources/about#related-alerts) of the server. The message about the server doesn't say
how many there are.

It is off by default, with every preset. Alertfold has to know two things:

- **That the server is down, and not something on it.** It does with Beszel, with a ping monitor
  of Uptime Kuma, and with a Gatus endpoint that starts with `icmp://`. For Alertmanager, add the
  label `down: server` to the rule that says it, and for custom events the same label. It has to be
  a critical outage. A port that is closed or a website that fails isn't enough.
- **What is on that server.** Alerts that name the server are, whichever
  [name](/docs/sources/about#names-of-servers) they use. For websites, list them in the `sites` of the
  server.

A server that runs on another one, such as a virtual machine, is sent when it goes down too.

## Attacks

A server exposed to the internet is attacked all day, and CrowdSec and fail2ban block most of it.
In a destination with `grouping`, those attacks don't send a message each:

- **What was blocked** goes in one message a day, with how many attacks there were of each type and
  from how many addresses. Where messages can be edited, it is sent with the first attack of the day
  and updated silently. By email, by Gotify and wherever else they cannot, it is sent when the day
  is over.
- **What nobody blocked** notifies you as any other alert, grouped by type of attack.
- **If there are many more than usual**, you get an alert of severity `warning` for that type. That
  is at least 10 different addresses in 15 minutes, and 4 times the average of the last 7 days. With
  no attacks from more than a day ago to compare with, it takes 20 addresses.

That alert notifies you again if the addresses double, but not in the first 15 minutes nor if
somebody has acknowledged it. It is resolved after an hour without that many, and that sends no
message: where messages can be edited, the one that there is says it. If you set `remind_from` to
`"warning"`, it also has reminders while it is open, as any other alert.

An SSH attack is the same type in CrowdSec and in fail2ban, and an address that both saw counts once.
Web and mail attacks are one type each. The others have the name of their scenario or jail.

`attacks` chooses how a destination hears of them, and each preset has its own:

| `attacks` | Default in | What it sends |
|---|---|---|
| `"each"` | `"loud"` | Each attack, as any other alert: they are grouped like the rest |
| `"daily"` | `"balanced"` | The message of the day, the alerts of many more than usual, and what nobody blocked |
| `"surges"` | `"quiet"` | The same without the message of the day |

:::note
Telegram and Discord only make a sound for critical alerts unless you change `sound_from`. To hear
when there are many more attacks than usual, set `sound_from = "warning"`.
:::

Each destination only hears of the sources that it gets alerts from. If those are not the same for
all of them, there is one message of the day, and one alert, for each group of sources. If Alertfold
was off when a day ended, it sends that message later, for up to 7 days, or for as long as
`retention_days` keeps the attacks if that is less.

Days begin at midnight in the time zone of the server, which is UTC in a container unless you set
`TZ`. Destinations without `grouping`, and webhooks, get every attack and nothing else. The Attacks
page of the web interface always lists them all. The messages of the day and the alerts about many
more than usual that some destination hears of are also in its list of alerts.

## Examples

### Fewer notifications on your phone

```toml
[[destinations]]
name = "phone"
[destinations.ntfy]
topic = "alerts-x7k2p9"
[destinations.grouping]
preset = "quiet"
```

### One message for each server

```toml
[destinations.grouping]
by = ["server"]
```

### A team chat and a phone

Destinations don't depend on each other. The chat has everything, and the phone only what is
critical:

```toml
[[destinations]]
name = "team"
[destinations.slack]
token = { env = "ALERTFOLD_SLACK_TOKEN" }
channel = "C0123456789"
[destinations.grouping]
by = ["server"]

[[destinations]]
name = "phone"
[destinations.ntfy]
topic = "alerts-x7k2p9"
[destinations.grouping]
preset = "quiet"

[[routes]]
destinations = ["team"]

[[routes]]
min_severity = "critical"
destinations = ["phone"]
```

### Email that doesn't fill your inbox

`"quiet"` sends an email every 5 minutes at most for each group, except for critical alerts.
This raises it to 15 minutes:

```toml
[destinations.grouping]
preset = "quiet"
update_seconds = 900
```

### Updates once a day

The first update waits an hour for others. Those that arrive later the same day are added to
the message without notifying you, as long as another one in it is still open:

```toml
[destinations.grouping.natures.update]
wait_seconds = 3600
window_seconds = 86400
max_minutes = 1440
grow_at = []
list = 50
```

### Critical alerts on their own

Each critical alert has its own message, and the others are grouped:

```toml
[destinations.grouping]
alone_from = "critical"
```

### Only some natures

```toml
[destinations.grouping]
enabled = false

[destinations.grouping.natures.vulnerability]
enabled = true
by = ["image"]
```

### Without reminders, or with more

```toml
[destinations.grouping]
remind_after = []

[destinations.grouping.natures.outage]
remind_after = [30, 60, 120]
remind_from = "warning"
```

Outages are repeated after 30 minutes, 1 hour and 2 hours, and then every 2 hours.

## Troubleshooting

### Alerts of the same problem are in different messages

- They have a different nature. For example, a slow website is a degradation, and one that
  doesn't answer is an outage.
- They arrived too far apart. Increase `window_seconds`.
- The first message is too old. Increase `max_minutes`.
- You use `by`, and one of them has another value, or Alertfold doesn't know it. Open the alert
  in the web interface to see what it is about, and add the
  [other names](/docs/sources/about#names-of-servers) of your servers.

### You aren't notified of an alert

First look in the web interface to see if Alertfold received it. If it did:

- It joined a message that was already there. Only what is
  [in this table](#when-you-are-notified) notifies you again. Use `tell_from = "warning"` to be
  notified when warnings join.
- It was over before `wait_seconds`, and `skip_brief` is on, as in `"quiet"`.
- It keeps coming back, and you were already notified. See `quiet_after`.
- It is on a server that is down, or has been failing for less than a minute, and
  [`wait_for_server`](#when-a-server-is-down) is on.
- It is silenced, or no route sends it to that destination.
- The message was sent without a sound. In Telegram and Discord, set `sound_from = "warning"`
  to hear warnings too.

### An alert arrives late

- `wait_seconds` holds the first message. It is `60` with `"quiet"`.
- `update_seconds` holds the next ones, up to `300` with `"quiet"`. A critical alert waits for a
  minute at most, and only if the group already told you about another one.
- [`wait_for_server`](#when-a-server-is-down), if it is on, holds what fails on a server for up to
  a minute, even if it is critical. What `wait_seconds` holds is counted after that.

### There are too many notifications

- Use `preset = "quiet"`.
- Remove values from `by`, so that more alerts share a message.
- If a check fails for a few seconds and recovers, `wait_seconds` and `skip_brief` leave it out.
- Silence what you already know about.
- If they are attacks, see [how to hear less of them](#attacks).

## Options

`preset` changes some of these defaults. See [what each preset changes](#what-each-preset-changes).

### What goes together

| Option | Default | Values | Description |
|---|---|---|---|
| `enabled` | `true` | | Enables grouping. Set it to `false` to turn grouping on only for certain natures |
| `by` | `[]` | See [the list](#choosing-what-to-group-by) | What alerts must have in common, besides their nature. If there are several, all of them must match. Security alerts default to `["attack"]`, unless `attacks` is `"each"` |
| `window_seconds` | `120` | `1` to `86400` | Maximum time since the last alert for a new one to join the group |
| `max_minutes` | `15` | `1` to `10080` | Maximum age of a group. Later alerts start a new one |
| `max_alerts` | `50` | `2` to `500` | Maximum number of alerts in a group |
| `alone_from` | `"never"` | A severity or `"never"` | Send alerts of this severity or higher in a message of their own |
| `list` | `15` | `1` to `50` | Maximum number of alerts listed in the message. The rest are shown as a count |

### When it is sent

| Option | Default | Values | Description |
|---|---|---|---|
| `preset` | `"balanced"` | `"loud"`, `"balanced"`, `"quiet"` | How much noise to make. See [Presets](#presets) |
| `wait_seconds` | `0` | `0` to `3600` | How long to hold the first alert so that others can join it. Open alerts at or above `tell_from` don't wait |
| `skip_brief` | `false` | | Don't send alerts that end before `wait_seconds` is over. It has no effect if `wait_seconds` is `0`. See [Brief alerts](#brief-alerts) |
| `update_seconds` | `10` | `0` to `3600` | Minimum time between a message and its next change. [Critical alerts](#presets) don't wait for it, unless `tell_from` is `"never"`. Defaults to `60` where [messages can't be edited](#messages-that-cant-be-edited). Button presses are applied immediately |

### What notifies you again

| Option | Default | Values | Description |
|---|---|---|---|
| `tell_from` | `"critical"` | A severity or `"never"` | Send the message again when an alert of this severity or higher joins |
| `grow_at` | `[5, 15, 40]` | Each from `2` to `500` | Send the message again when this many of its alerts are open. If you set it, no number can be higher than the `max_alerts` that applies there. `[]` to never do it |
| `quiet_after` | `3` | `0`, or `2` to `1000` | Number of times in a row that an alert can come back before it stops making a sound. `0` to always notify. See [Alerts that keep coming back](#alerts-that-keep-coming-back) |
| `remind_after` | `[60, 240, 1440]` | Each from `30` to `43200` | Minutes after which an alert that is still open, and that nobody has acknowledged, notifies you again. The highest one repeats. `[]` to never do it. See [Reminders](#reminders) |
| `remind_from` | `"critical"` | A severity or `"never"` | Send reminders of alerts of this severity or higher |
| `wait_for_server` | `false` | | Don't send what fails on a server that is down until it is back, even if it is critical. What fails on any server is sent up to a minute later. See [When a server is down](#when-a-server-is-down) |
| `attacks` | `"daily"` | `"each"`, `"daily"`, `"surges"` | How to hear of what CrowdSec and fail2ban block. See [Attacks](#attacks) |

The severities are `"critical"`, `"warning"` and `"info"`.

### What each preset changes

| Option | `"loud"` | `"balanced"` | `"quiet"` |
|---|---|---|---|
| `window_seconds` | `120` | `120` | `600` |
| `max_minutes` | `15` | `15` | `60` |
| `wait_seconds` | `0` | `0` | `60` |
| `skip_brief` | `false` | `false` | `true` |
| `update_seconds` | `10` or `60` | `10` or `60` | `30` or `300` |
| `tell_from` | `"warning"` | `"critical"` | `"critical"` |
| `quiet_after` | `0` | `3` | `2` |
| `grow_at` | `[5, 15, 40]` | `[5, 15, 40]` | `[10, 40]` |
| `remind_after` | `[30, 60, 240, 1440]` | `[60, 240, 1440]` | `[240, 1440]` |
| `remind_from` | `"warning"` | `"critical"` | `"critical"` |
| `attacks` | `"each"` | `"daily"` | `"surges"` |

The second number of `update_seconds` is for [messages that can't be edited](#messages-that-cant-be-edited).
Options that you set yourself take precedence over the preset, and the options that aren't in
the table don't depend on it. If you set a preset for a nature, it also replaces what the
destination sets for the options of the table:

```toml
[destinations.grouping]
preset = "quiet"
by = ["server"]

[destinations.grouping.natures.outage]
preset = "loud"          # still grouped by server
```

### Different options for each nature

You can override any option for a specific nature: `outage`, `degradation`, `security`,
`vulnerability`, `update` or `task`.

```toml
[destinations.grouping]
by = ["labels.cluster"]

[destinations.grouping.natures.security]
enabled = false

[destinations.grouping.natures.update]
wait_seconds = 300
max_minutes = 720
window_seconds = 43200
```

What a nature doesn't set comes from the destination, and then from the preset. Here outages
and updates are grouped by cluster, and security alerts are sent one by one. If the nature has
a `preset` of its own, it goes [before the options of the destination](#what-each-preset-changes).

## Details

- Each number of `grow_at` notifies you once, whatever `tell_from` says, even if alerts of
  the group are resolved and others open. If many open together, you are notified once.
  Silenced alerts don't count, nor do those that
  [keep coming back](#alerts-that-keep-coming-back) once they no longer notify you.
  Acknowledged alerts do count, because a problem that spreads matters even if somebody is
  working on it, but they don't make the notification more urgent.
- Buttons apply to every open alert in the group.
- Alerts that couldn't be delivered, for example during a network outage, are grouped
  when delivery resumes. If an alert at or above `tell_from` joins them, or one of
  them becomes more severe and is now at or above it, Alertfold tries again at once. If
  that fails too, later alerts wait for the next retry.
- Silenced alerts stay in the message, but don't notify you.

## Group templates

Use `group_template` in the table of the channel to customize grouped messages, or
`group_templates.NATURE` for a specific nature. The syntax and the tags are the same as in
[message templates](/docs/messages). Webhooks don't group alerts, and the subject of a
grouped email is always the one of its first alert.

| Variable | Description |
|---|---|
| `icon`, `nature` | Icon and nature of the group |
| `title` | Name of the nature, such as `Outages` |
| `state` | Summary, such as `2 open, 1 resolved` |
| `total`, `open`, `resolved` | Number of alerts. `resolved` leaves out those that came back in another message |
| `alerts` | Listed alerts. Each one has the variables of a message template, plus `url` |
| `more` | Number of alerts that aren't listed |
| `color` | Color of the most important alert, such as `#cf222e` |
| `page` | Address of Alertfold, if `url` is set in `[web]` |

```toml
[destinations.telegram]
group_template = '''
{{ icon }} <b>{{ title }}</b> ({{ total }})
{% for alert in alerts %}{{ alert.icon }} {{ alert.title }}
{% endfor %}{% if more %}+{{ more }}{% endif %}'''
```
