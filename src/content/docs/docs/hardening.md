---
title: "Protect it"
description: "Sign-in, private networks and what may be public."
sidebar:
  order: 1
---

<!-- From Alertfold 4c26dfe84b8d, by scripts/docs.mjs. Change it there. -->

## Protect the page

Whoever opens the page can read every alert and send tests from the playground.
How to protect it is up to you. Some ways, which can be combined:

| | How | Good for |
|---|---|---|
| **Single sign-on (SSO)** with forward authentication | The reverse proxy asks an identity provider about each visit, and sends whoever has not signed in to its login page. With Traefik ([`ForwardAuth`](https://doc.traefik.io/traefik/middlewares/http/forwardauth/)), Caddy ([`forward_auth`](https://caddyserver.com/docs/caddyfile/directives/forward_auth)) or nginx ([`auth_request`](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html)), and [authentik](https://docs.goauthentik.io/add-secure-apps/providers/proxy/), [Authelia](https://www.authelia.com/integration/proxies/introduction/) or [OAuth2 Proxy](https://oauth2-proxy.github.io/oauth2-proxy/) | Teams: each person has their own account, and two-factor authentication if the provider has it |
| **HTTP Basic authentication** | `password` in `[web]`, with nothing else to install | One person or a few. Use a long random password, and always HTTPS |
| **Private network (VPN)** | Do not publish the page: reach it through WireGuard, Tailscale or similar | When nobody outside needs it |
| **IP allowlist** | The proxy only lets some addresses in, as Traefik's [`IPAllowList`](https://doc.traefik.io/traefik/middlewares/http/ipallowlist/) | An extra layer in an office with a fixed address |

With a proxy that asks for a login:

- Leave out `/api/v1/events`, `/healthz`, `/healthz/deliveries` and `/telegram/`:
  tools cannot sign in. The first and the last have secrets of their own.
- Protect everything else, `/playground/` included, and not only `/`.
- Let nothing reach Alertfold without going through the proxy, or it can skip the
  login. That includes other containers on the same network. If you cannot, set a
  `password` as well.
- For the alerts to say who is on them, set `user_header` in `[web]` to the header
  where the proxy puts the name, such as `Remote-User` with Authelia or
  `X-authentik-username` with authentik. The proxy has to replace the one that a
  visitor may send. Without it, everybody is the `username`, or "Somebody" if there is
  no password.

## The Telegram webhook

If you use `webhook_url`:

- Make only `/telegram/` public, and keep the page and `/api/` on your own
  network if your tools are there too.
- Let only Telegram reach `/telegram/`. It sends from `149.154.160.0/20` and
  `91.108.4.0/22`; check
  [the ranges it publishes](https://core.telegram.org/bots/webhooks#an-open-port),
  as they can change. Behind a CDN, filter there or by the visitor's real
  address, because your proxy only sees the CDN's.

This is an extra layer: requests without the secret that only Telegram and
Alertfold know are refused anyway.
