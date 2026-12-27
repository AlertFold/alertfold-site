---
title: "How sources work"
description: "Every tool sends to the same address, with a token of its own."
sidebar:
  order: 0
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

Each source has a token of its own, sent as `Authorization: Bearer ...`. They
all post to `/api/v1/events`: the token says which source it is, and `kind`
says how to read what it sends. GitHub is different: it signs with the token.

| Answer | Meaning |
|---|---|
| 202 | Kept. It will reach its destinations |
| 401 | No source has that token, or signed it |
| 403 | The source may not send that nature |
| 413 | Over 16 MB |
| 422 | It cannot be read; the body says why |
