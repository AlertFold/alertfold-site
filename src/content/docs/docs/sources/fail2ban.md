---
title: "fail2ban"
description: "Receive a notice for every address that fail2ban bans."
website: "https://github.com/fail2ban/fail2ban"
sidebar:
  order: 13
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

Create `/etc/fail2ban/action.d/alertfold.conf`:

```ini
[Definition]
# Don't report existing bans again when fail2ban restarts.
norestored = 1
actionban = curl -sSf --max-time 10 -o /dev/null -H @/etc/fail2ban/alertfold.header \
            --data-urlencode "host=<fq-hostname>" \
            --data-urlencode "jail=<name>" \
            --data-urlencode "ip=<ip>" \
            --data-urlencode "time=<time>" \
            --data-urlencode "failures=<failures>" \
            --data-urlencode "bantime=<bantime>" \
            --data-urlencode "matches=<matches>" \
            https://alerts.alertfold.com/api/v1/events
```

Store the token in `/etc/fail2ban/alertfold.header`, readable only by root, so that it
doesn't appear in the process list:

```
Authorization: Bearer the-token
```

Then add the action to `jail.local`, after the one that applies the ban:

```ini
[DEFAULT]
action = %(action_)s
         alertfold
```

Each ban is sent as a notice with severity `info`, or with the others in
[one message a day](/docs/grouping) if the destination has `grouping`. You aren't notified
when it expires. Bans are listed in the Attacks page of the web interface, next to those of
CrowdSec, instead of in the main alert list.

Only `jail`, `ip` and `time` are required. Without `bantime`, Alertfold can't tell if the
address is still banned. Use `host` to tell servers apart when several
of them share a source. `matches` contains the log lines that triggered the ban, so remove
it if you don't want them to reach your destinations.
