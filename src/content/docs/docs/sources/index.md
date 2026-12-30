---
title: "Sources overview"
description: "How tools authenticate and send alerts to Alertfold."
sidebar:
  label: Overview
  order: 0
---

<!-- From Alertfold d0bac9afafc4, by scripts/docs.mjs. Change it there. -->

A source is a tool that sends alerts to Alertfold. Every source posts to
`/api/v1/events` and authenticates with its own token in the `Authorization: Bearer`
header. The token identifies the source, and its `kind` determines how the request is
parsed. GitHub is the exception: it signs requests with the token instead of sending it.

| Status | Meaning |
|---|---|
| 202 | The alert was stored and will be delivered |
| 401 | The token or signature doesn't match any source |
| 403 | The source isn't allowed to send alerts of this nature |
| 413 | The request is larger than 16 MB |
| 422 | The request couldn't be parsed. The response body explains why |
