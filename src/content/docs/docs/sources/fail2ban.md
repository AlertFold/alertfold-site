---
title: "fail2ban"
description: "Send the bans of fail2ban to Alertfold."
sidebar:
  order: 9
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

In `/etc/fail2ban/action.d/alertfold.conf`:

```ini
[Definition]
# Not again for each address when fail2ban restarts.
norestored = 1
actionban = curl -sSf --max-time 10 -o /dev/null -H @/etc/fail2ban/alertfold.header \
            --data-urlencode "host=<fq-hostname>" \
            --data-urlencode "jail=<name>" \
            --data-urlencode "ip=<ip>" \
            --data-urlencode "time=<time>" \
            --data-urlencode "failures=<failures>" \
            --data-urlencode "bantime=<bantime>" \
            --data-urlencode "matches=<matches>" \
            https://alerts.example.com/api/v1/events
```

The token goes in `/etc/fail2ban/alertfold.header`, that only root can read, so
that it is not in the list of processes:

```
Authorization: Bearer the-token
```

And in `jail.local`, after the action that bans:

```ini
[DEFAULT]
action = %(action_)s
         alertfold
```

Each ban is a notice with severity `info`, and nobody is told when it ends.
`host` tells apart several servers that share a source. `matches` are the lines
of the log that caused it: leave it out if they should not reach your
destinations. Only `jail`, `ip` and `time` are needed.
