---
title: "Security"
description: "Protect the web interface and the Telegram webhook."
sidebar:
  order: 1
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

## Securing the web interface

Anyone with access to the web interface can read every alert, silence it and send test
messages. Choose at least one of these methods to protect it:

| Method | Setup | Recommended for |
|---|---|---|
| **Single sign-on** | Forward authentication in your reverse proxy: Traefik [`ForwardAuth`](https://doc.traefik.io/traefik/middlewares/http/forwardauth/), Caddy [`forward_auth`](https://caddyserver.com/docs/caddyfile/directives/forward_auth) or nginx [`auth_request`](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html), with an identity provider such as [authentik](https://docs.goauthentik.io/add-secure-apps/providers/proxy/), [Authelia](https://www.authelia.com/integration/proxies/introduction/) or [OAuth2 Proxy](https://oauth2-proxy.github.io/oauth2-proxy/) | Teams. Each person has their own account, with two-factor authentication if the provider supports it |
| **HTTP Basic authentication** | Set `password` in `[web]`. Use a long random password, such as one generated with `openssl rand -hex 32`, and only over HTTPS. Alertfold doesn't start if it has fewer than 16 characters | One person or a small team |
| **VPN** | Don't expose Alertfold to the internet. Reach it through WireGuard, Tailscale or similar | Private networks |
| **IP allowlist** | Restrict access by address in the reverse proxy, for example with Traefik's [`IPAllowList`](https://doc.traefik.io/traefik/middlewares/http/ipallowlist/) | An extra layer when you have a fixed address |

If you use forward authentication:

- Exclude `/api/v1/events`, everything under `/api/v1/sources/` (if you use per-source paths),
  `/healthz`, `/healthz/deliveries` and `/telegram/`, because tools can't sign in. The
  events APIs and the Telegram webhook have their own authentication. To accept
  only per-source paths, set [`per_source_only = true`](/docs/sources), in versions newer than
  0.0.4. It also applies to what doesn't go through the proxy.
- Protect every other path, including `/playground` and what is under it.
- Make sure Alertfold can only be reached through the proxy. Otherwise, other containers
  on the same network could bypass the login. If you can't guarantee this, set a
  `password` as well.
- To show who acknowledged an alert, set `user_header` in `[web]` to the header that
  contains the username, such as `Remote-User` for Authelia or `X-authentik-username` for
  authentik. The proxy must overwrite this header if a client sends it. If it isn't set,
  actions are attributed to `username`, or to "Somebody" if there is no password.

## Securing the Telegram webhook

If you use `webhook_url`:

- Expose only `/telegram/` to the internet. If your tools are on a private network, keep
  the web interface and `/api/` there too.
- Restrict `/telegram/` to Telegram's addresses, currently `149.154.160.0/20` and
  `91.108.4.0/22`. These can change, so check the
  [list published by Telegram](https://core.telegram.org/bots/webhooks#an-open-port).
  Behind a CDN, apply the filter there or use the client's real address, because your
  proxy only sees the CDN's.

The allowlist is an additional layer. Alertfold already rejects requests that don't carry
the secret it shares with Telegram.
