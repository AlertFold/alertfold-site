---
title: How it works
description: Natures, severities, repeats, and what happens to an alert from beginning to end.
---

A **source** is a tool that sends alerts. A **destination** is where they go, such as a
chat or a mailbox. In between, Alertfold decides which reports are the same problem, what
kind of problem it is and who has to know.

## Nature: what it is

Every alert has one of six natures. In Telegram, each one is a topic.

| Nature | What it means | For example |
|---|---|---|
| `outage` | Something is down | The shop does not answer |
| `degradation` | It works, but not well | The disk is almost full |
| `security` | Somebody is trying something | Many failed logins |
| `vulnerability` | A hole that needs a patch | An image with a critical CVE |
| `update` | A newer version is out | Grafana has a new release |
| `task` | A job that did not finish | The backup failed |

The source decides the nature, and most need nothing from you. With Alertmanager you can
[say it in the rule](/docs/sources/alertmanager).

## Severity: how bad it is

`info`, `warning` or `critical`. [Routes](/docs/routes) can use it, and so does the sound: in
Telegram only critical alerts have one, unless you change `sound_from`.

## Key: whether it is the same one

Each report has a `key`. While a problem is open, another report with the same key from the
same source is a repeat: it is counted, and nobody gets a new message. If it gets worse,
you are told.

Two tools that see the same problem are two alerts, because their keys are not the same.
They can [share a message](/docs/grouping).

## From beginning to end

1. **It arrives.** Alertfold saves it before it answers, so what it accepted is not lost
   if the server restarts.
2. **It goes out**, to every destination that a route says.
3. **It changes.** Repeats are counted. Where a message can change, it does; by email, there
   is another one in the same conversation.
4. **It ends**, when the source says so. An alert that somebody silenced still ends.
5. **It is deleted**, 90 days after it ended, or what `retention_days` says.

A `notice` is different: it happened once, such as a ban or a new version, and it has no end.

## If a destination does not answer

Alertfold tries again, first after 5 seconds and then less often, up to every 15 minutes. It
gives up after 100 times, which is about a day. The others do not wait for the one that fails.
