---
title: "Sources overview"
description: "How tools authenticate and send alerts to Alertfold."
sidebar:
  label: Overview
  order: 0
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

A source is a tool that sends alerts to Alertfold. By default, sources post to
`/api/v1/events`. Each one authenticates with its own token in the `Authorization: Bearer`
header. The token identifies the source, and its `kind` determines how the request is
parsed. GitHub signs requests with the token instead of sending it, and TLS sources accept
either a Bearer token or an HMAC-SHA256 signature.

| Status | Meaning |
|---|---|
| 202 | The alert was stored and will be delivered |
| 401 | The token or signature doesn't match any source |
| 403 | The source isn't allowed to send alerts of this nature, or has to use its own path |
| 413 | The request is larger than 16 MB |
| 422 | The request couldn't be parsed. The response body explains why |

You can also post to `/api/v1/sources/{name}/events`, where `{name}` is the source's
`name` in the TOML configuration (never its token). That path only checks the token or
signature of that source, accepts the same `?copy=NAME` query parameter, and returns `401`
if `{name}` doesn't exist or doesn't match the credentials.

If a tool gets a `401`, look at the log of Alertfold:

- If the token or signature belongs to a source, but the address has the name of another or one
  that doesn't exist, a warning says which source sent it.
- If it belongs to no source, the request is only counted, because anyone can send one. A
  warning says how many there were, up to a minute later.

The log never has the token, nor a name in the address that isn't one of your sources.

`/api/v1/events` still accepts every source. To accept only per-source paths, set
`per_source_only = true` at the top of the configuration, before any table. Both the
setting and the paths need a version newer than 0.0.4.

Change the URL in every tool first, and keep its `?copy=NAME` if it has one. Rust programs
need `.source("name")` in the `alertfold-sdk` client. To see which sources still use
`/api/v1/events`, run Alertfold for a while with the environment variable
`RUST_LOG=info,alertfold=debug`: each request there writes `sent to /api/v1/events` with
the name of the source to the log. With the setting on, Alertfold refuses those requests
with `403` and the path to use, and writes a warning. **Those alerts are lost** unless the
tool sends them again, and GitHub, for example, doesn't.
