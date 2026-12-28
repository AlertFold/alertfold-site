---
title: "Web interface"
description: "Browse and silence alerts, and preview message templates."
sidebar:
  order: 7
---

<!-- From Alertfold 4ca1f3d6a4f2, by scripts/docs.mjs. Change it there. -->

The dashboard shows open alerts, a timeline of recent ones and the health of your sources
and destinations. You can acknowledge or silence an open alert there or on its own page. In
a list of alerts, press `J` and `K` to go to the next and the previous one.

The theme and the language follow your browser. To use others, press the buttons at the end
of the bar, which is at the side on wide screens and at the top on the rest: your browser
remembers them.

The list at `/alerts` can be filtered by status, category, severity and source. Filters
are kept in the URL, so you can bookmark a view such as `/alerts?nature=security`.

The page of an alert also lists the [related ones](/docs/sources/about#related-alerts), whichever tool
sent them.

## Software

If you have a source of kind `trivy`, `github`, `diun` or `watchtower`, the page at
`/software` joins what they say about each image and repository:

- **To do**: open vulnerabilities with a fix, failed updates and workflows, exposed secrets,
  and new versions. Something can be done about these.
- **Vulnerabilities in several places**: those that are open in more than one image or
  repository.
- **Without a fix yet**: images and repositories with nothing to do but wait.
- **Latest updates made**, as Watchtower reports them.

A new version that Diun reports stays there for 30 days, or until Watchtower says that it was
installed in one server. One that Watchtower reports leaves 8 days after it stops repeating it,
such as when you update by hand. Only Watchtower says where an image runs. When Trivy knows which repository an image is built
from, each one shows the other. These alerts are also in the general lists.

## Linking messages to alerts

Set `url` in `[web]` to the public address of Alertfold, and every message will include a
link to its alert:

```toml
[web]
url = "https://alerts.alertfold.com"
```

## Playground

Use `/playground` to preview a message template as you write it and to send a test
message to any destination.

- Edit the template in the **Visual** or **Code** tab. Some templates, such as those with
  conditional HTML tags, can only be edited as code.
- Under **Values**, pick a sample or a real alert and change its fields to see how the
  message handles long titles or missing values. This doesn't modify the alert.
- The playground doesn't save anything. When you are done, copy the result from the
  **Configuration** tab into `alertfold.toml`.
