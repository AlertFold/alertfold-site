---
title: "Web interface"
description: "What each page shows, how to act on an alert, and how to preview message templates."
sidebar:
  order: 7
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Alertfold serves its web interface at the address in `listen`. It shows what is open now, the
history of every alert and what your tools know about your websites, your software and who
attacks you. Before you expose it, [protect it](/docs/hardening#securing-the-web-interface).

| Page | What it answers | When it is there |
|---|---|---|
| [Now](#now) | What needs somebody? | Always |
| [Alerts](#alerts) | What is open, and what happened before? | Always |
| [Trends](#trends) | What alerts the most, and how long does it last? | Always |
| [Websites](#websites) | Are my websites up, and how fast are they? | If Alertfold reads a Gatus |
| [Software](#software) | What should I update or fix? | With Trivy, GitHub, Diun or Watchtower |
| [Attacks](#attacks) | Who attacks, how, and was it blocked? | With CrowdSec or fail2ban |
| [Setup](#setup) | Do my sources and destinations work? | Always |

To look around without configuring anything, run the demo and open `http://127.0.0.1:8080`. All
the pictures here are from it:

```sh
docker run -p 127.0.0.1:8080:8080 ghcr.io/alertfold/alertfold:latest demo --listen 0.0.0.0:8080
```

The pages refresh on their own, and the title of the browser tab says how many alerts are open. The
theme and the language, English or Spanish, follow your browser. To use others, press the buttons
at the end of the bar: your browser remembers them.

## Now

The first page is for a quick look: how many alerts need somebody, and which ones.

<img class="dark:sl-hidden" src="/docs/images/now-light.png" alt="The headline says that 9 alerts need somebody, 1 of them critical. Below, a large red strip says that the API is down, and smaller ones show the other open alerts, each with the buttons I am on it and Silence." width="1800" height="1125" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/now-dark.png" alt="The headline says that 9 alerts need somebody, 1 of them critical. Below, a large red strip says that the API is down, and smaller ones show the other open alerts, each with the buttons I am on it and Silence." width="1800" height="1125" loading="lazy">

- **An alert needs somebody** while it is open and nobody has acknowledged or silenced it. Those come
  first, the most severe on top.
- **The last 24 hours**, or 7 or 30 days, are drawn below: when each alert was open, and for how long.
- **Websites** and **Attacks** have a summary at the end, if you have those pages.

### Acting on an alert

You can do it here and on the page of each alert, and it counts for every destination:

- **I'm on it** acknowledges the alert, so that the others know that somebody is taking care of it. With
  [grouping](/docs/grouping#reminders), its reminders stop.
- **Silence** stops its notifications for 1 hour, for 1 day or until it ends. You are notified again if
  it becomes more severe, or if it is still open when the silence expires.

To show who did it, tell Alertfold [who is signed in](/docs/hardening#securing-the-web-interface).

## Alerts

The list at `/alerts` has a tab for the open alerts, one for the resolved ones and one for the notices,
which are things that happened once, such as a new version. You can filter it by category, severity,
source, server, software, website or app, and whether somebody is on it or it is silenced.
The filters are kept in the URL, so you can bookmark a view such as `/alerts?app=shop&server=app-1`.

**Server** uses the server names Alertfold knows, including configured aliases. **Software** matches
images and repositories. **Website/app** groups alerts that share a domain, service, image, repository
or an application label (`app`, `application` or `app.kubernetes.io/name`). Names match exactly.

On **Open**, tick the alerts you want to handle together. The checkbox at the top selects the visible
rows. If there are more, **Select all results** includes the other matches. You can then untick
individual rows. Changing filters clears the selection. New alerts do not join it automatically.
A single action can handle up to 250,000 alerts. If more match, narrow the filters before selecting
all results. Alertfold never silently truncates a selection.

Choose **I'm on it**, **Release**, **Silence** or **End the silence**. Each action skips alerts that
have ended or are already in the requested state. For example, silencing a group leaves existing
silence durations in place. The result shows how many alerts changed.

What CrowdSec and fail2ban report isn't in this list, as it would hide the rest: it is in
[Attacks](#attacks).

The page of an alert has everything that is known about it:

<img class="dark:sl-hidden" src="/docs/images/alert-light.png" alt="The page of the alert The API is down. On the left, the list of open alerts. On the right, what happened: it was reported as warning, changed to critical 5 minutes later and was reported 18 more times." width="1800" height="1125" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/alert-dark.png" alt="The page of the alert The API is down. On the left, the list of open alerts. On the right, what happened: it was reported as warning, changed to critical 5 minutes later and was reported 18 more times." width="1800" height="1125" loading="lazy">

- **What happened**: when it was reported, when it became more or less severe, and who acknowledged or
  silenced it.
- **Related alerts**, whichever tool sent them: those on the same server around the same time, and the
  earlier ones about the same thing. See [how they are found](/docs/sources/about#related-alerts).
- **Details**: its source, how many times it was reported, its labels, and which
  [copies of the tool](/docs/sources/copies) still report it.

Press `J` and `K` to go to the next alert of the list and to the previous one.

## Trends

Use `/trends` to find what to fix so that it stops alerting. It covers the last 7, 30 or 90 days, but
never more than `retention_days`:

<img class="dark:sl-hidden" src="/docs/images/trends-light.png" alt="A bar for each of the last 30 days with its new alerts by severity. Below, a table with the time to resolve each category, and a list of what alerts the most." width="1800" height="1125" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/trends-dark.png" alt="A bar for each of the last 30 days with its new alerts by severity. Below, a table with the time to resolve each category, and a list of what alerts the most." width="1800" height="1125" loading="lazy">

- **New alerts per day**, by severity.
- **Time to resolve**: the median and the longest of each category.
- **What alerts the most**: the ten services, or sources, with the most alerts. The first ones are
  good candidates for a fix, or for a threshold that is less strict.

## Websites

If a source has a [`[sources.read]`](/docs/sources/gatus#reading-its-checks) section, the page at
`/websites` shows how each website is, also while nothing is wrong:

<img class="dark:sl-hidden" src="/docs/images/websites-light.png" alt="Six websites with their uptime, their response time and the days left on their certificates. One of them is down, and it comes first." width="1360" height="850" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/websites-dark.png" alt="Six websites with their uptime, their response time and the days left on their certificates. One of them is down, and it comes first." width="1360" height="850" loading="lazy">

- **Uptime**: how much of the time the website answered to somebody. If it fails from one
  place and works from another, it counts as up. It is counted in minutes, so a failure of a
  few seconds may only show in the failed checks. Periods without checks are left out.
  Green means all checks passed. A vertical stripe on the right shows failed checks in amber
  or downtime in red. Even a single failure has a minimum visible width. Point at the interval
  for the exact figures.
- **Response time** from each place, and the share of its checks that went well.
- **Certificate**: how many days it has left.

Those that are down, or that only some places reach, come first. Each website has its own page, for the
last 24 hours or for up to 90 days:

<img class="dark:sl-hidden" src="/docs/images/website-light.png" alt="The page of a website that has been down for 23 minutes: its uptime by hour, and its response time from Lisbon and from Singapore, with the hours that failed in red." width="1800" height="1125" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/website-dark.png" alt="The page of a website that has been down for 23 minutes: its uptime by hour, and its response time from Lisbon and from Singapore, with the hours that failed in red." width="1800" height="1125" loading="lazy">

Below are its alerts, its latest failed checks and what is checked. The page also warns you when the
checks of every place have failed for 15 minutes and no alert about it is open, which usually means
that Gatus isn't sending them. If the checks stop, the website is shown as not checked lately
instead.

Each check is kept for two days, or up to four if there are few of them, and then the totals
of each hour for as long as `retention_days` says. To change when a certificate is shown as a
problem, or to hide the page and stop reading:

```toml
[web.pages]
certificate_warning = "30d" # 14d by default
websites = false
```

## Software

If you have a source of kind `trivy`, `github`, `diun` or `watchtower`, the page at
`/software` joins what they say about each image and repository:

<img class="dark:sl-hidden" src="/docs/images/software-light.png" alt="The headline says that 6 images and repositories need something. Below, each one with what to do: a version that fixes vulnerabilities, and new versions." width="1800" height="1125" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/software-dark.png" alt="The headline says that 6 images and repositories need something. Below, each one with what to do: a version that fixes vulnerabilities, and new versions." width="1800" height="1125" loading="lazy">

- **To do**: open vulnerabilities with a fix, failed updates and workflows, exposed secrets,
  and new versions. Something can be done about these.
- **Vulnerabilities in several places**: those that are open in more than one image or
  repository.
- **Without a fix yet**: images and repositories with nothing to do but wait.
- **Latest updates made**, as Watchtower reports them.

A new version that Diun reports stays there for 30 days, or until Watchtower says that it was
installed in one server. One that Watchtower reports leaves 8 days after it stops repeating it,
such as when you update by hand. Only Watchtower says where an image runs. When Trivy knows
which repository an image is built from, each one shows the other. These alerts are also in the
general lists.

## Attacks

If you have a source of kind `crowdsec` or `fail2ban`, the page at `/attacks` shows who
attacks, how and what was done about it:

<img class="dark:sl-hidden" src="/docs/images/attacks-light.png" alt="A world map of where the attacks come from, with the countries, the rules, the targets and the networks that have the most." width="1360" height="850" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/attacks-dark.png" alt="A world map of where the attacks come from, with the countries, the rules, the targets and the networks that have the most." width="1360" height="850" loading="lazy">

- **Overview** has the attacks over time, where they come from, how, what they go for and who attacks
  the most. Press a country, a rule, a target or a network to see only its attacks.
- **Attacks** and **Addresses** are the complete lists. An address says how long it is still blocked for.
- **Health** says if CrowdSec reads your logs and if your servers ask it what to block. It needs its
  [metrics](/docs/sources/crowdsec#health-metrics).

### Worth a look

Most attacks need nothing from you. This part of the overview lists the ones that may:

- Addresses that both CrowdSec and fail2ban caught, which are unlikely to be a mistake.
- Three or more neighbors in the same range that attack. You can copy the command that blocks the range.
- Addresses that came back after their block ended, so a longer one would have kept them out.
- Addresses that fail2ban banned on one server after another.
- CrowdSec rules that are only a simulation and caught addresses that no other rule blocked.

### With CrowdSec and fail2ban

Each attack and each address says which source saw it. With both of them:

- The attacks of an address are together, whichever tool saw them. If both saw the same
  attack, it counts twice.
- fail2ban doesn't say where an address is from. If CrowdSec has seen it too, its country and
  network are used.
- CrowdSec blocks on all its servers, and fail2ban only on its own. If only fail2ban blocks an
  address, the page says on which servers.

### The map

On the map, each country is redder the more attacks came from it in the days that you chose.
The lights are where the newest ones came from, whatever the days: those of the last 24 hours,
or of the last 12, 6, 3 or 1 if there are more than 300. The text below the map says which.
CrowdSec gives the coordinates of an address if it has the `crowdsecurity/geoip-enrich` parser,
and Alertfold keeps them to a tenth of a degree. Without them, the light is in the middle of the
country. Your servers are there too if you say [where they are](/docs/sources/crowdsec#server-locations).

### How long blocks are shown

A block is shown until it is due to end: Alertfold doesn't know if somebody removes it
before. If a ban of fail2ban came without `bantime`, the page says that how long it lasts is
unknown.

Blocks are known from the alerts, which are deleted after `retention_days`. A ban that lasts
longer than that, such as one for good, is no longer shown after it, although fail2ban still
applies it.

## Setup

Use `/config` to see if everything is connected. It doesn't change the configuration, which is only in
`alertfold.toml`:

- **Destinations** says if each one is up to date, how many alerts wait to be sent and the last error.
  It also has the links to connect a [Telegram](/docs/channels/telegram) chat.
- **Sources** says when each one last sent something. If a tool that should be sending says **Nothing yet**,
  check its address and its token.
- **Playground** is to write message templates.

### Playground

Use `/playground` to preview the message template of any destination as you write it and
to send a test message.

<img class="dark:sl-hidden" src="/docs/images/playground-light.png" alt="On the left, the template of a destination in the visual editor. On the right, the message as it would arrive, a button to send a test, and the values of the alert." width="1800" height="1125" loading="lazy">
<img class="light:sl-hidden" src="/docs/images/playground-dark.png" alt="On the left, the template of a destination in the visual editor. On the right, the message as it would arrive, a button to send a test, and the values of the alert." width="1800" height="1125" loading="lazy">

- Edit the template in the **Visual** or **Code** tab. Some templates, such as those with
  conditional HTML tags, can only be edited as code.
- Under **Values**, pick a sample or a real alert and change its fields to see how the
  message handles long titles or missing values. This doesn't modify the alert.
- The playground doesn't save anything. When you are done, copy the result from the
  **Configuration** tab into `alertfold.toml`.

## Linking messages to alerts

Set `url` in `[web]` to the public address of Alertfold, and every message will include a
link to its alert:

```toml
[web]
url = "https://alerts.alertfold.com"
```
