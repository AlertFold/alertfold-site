---
title: "TLS certificates"
description: "Get an alert before TLS certificates expire, or when an unexpected one is issued."
sidebar:
  order: 16
---

<!-- From Alertfold cf21c31ef2ff, by scripts/docs.mjs. Change it there. -->

Use this source for normalized certificate alerts from self-hosted ACME hooks,
`alertfold check-tls`, managed KMS or managed edge push adapters, and Certificate
Transparency watchers:

```toml
[[sources]]
name = "tls"
kind = "tls"
token = { env = "ALERTFOLD_TLS_TOKEN" }

# Optional: domains probed directly by `alertfold check-tls`.
[[sources.checks]]
domain = "shop.example.com"
port = 443          # defaults to 443
warn_days = 14      # defaults to 14
provider = "check-tls" # defaults to "check-tls"
```

## Authentication

Requests to `POST /api/v1/events` accept either authentication method with the same source
`token`:

- `Authorization: Bearer $TOKEN`
- `X-Hub-Signature-256: sha256=<hex>` where `<hex>` is the lowercase hexadecimal HMAC-SHA256
  of the raw request body using `$TOKEN` as the key

## Payload format

| Field | Required | Description |
|---|---|---|
| `scope` | Yes | `self_hosted`, `managed_edge`, `managed_kms`, or `ct_log` |
| `provider` | Yes | Lowercased identifier without whitespace or colons (for example `certbot`, `acme.sh`, `caddy`, `check-tls`, `certspotter`) |
| `account_or_zone` | No | Account, project, or zone identifier |
| `domain` | Yes | Domain name or IP address (lowercased, no whitespace, no port). An IPv6 address is between brackets in the alert key |
| `port` | No | Port `1..=65535`, defaults to `443` |
| `status` | Yes | `expiring`, `expired`, `renewal_failed`, `invalid`, `unreachable`, `unexpected_issuance`, or `ok` |
| `expires_at` | No | Expiry timestamp in RFC 3339 format (UTC) |
| `days_left` | No | Whole days remaining (negative once expired). For `expiring`, it is calculated from `expires_at` if missing |
| `issuer` | No | Certificate issuer name |
| `fingerprint` | No | Certificate fingerprint or serial (colons and spaces are stripped, lowercased). `unexpected_issuance` needs this or `expires_at` |
| `detail` | No | Optional error reason (for example TCP/DNS timeout or handshake error) |

## Alert key and status mapping

Ongoing conditions share the key `tls:{scope}:{provider}:{account_or_zone}:{domain}:{port}`
when `account_or_zone` is set (or `tls:{scope}:{provider}:{domain}:{port}` when omitted),
so alerts from different accounts, regions, or vaults never collide or resolve each other.
Alertfold folds updates in place as expiry escalates from warning to critical to expired,
and resolves when the same source later reports `status: "ok"`.

`renewal_failed` appends `:renewal` to that key. It is an alert of its own, so that the
notices of an approaching expiry don't replace it, and `status: "ok"` closes both.

For `unexpected_issuance` (CT log watchers), Alertfold emits a one-off notice and appends
`:{fingerprint}` (or `:{expires_at}` when no fingerprint is provided) so separate
unexpected certificates aren't suppressed while retries of the same certificate stay
idempotent.

| `status` | Condition | Nature | Severity | Kind |
|---|---|---|---|---|
| `expiring` | `days_left > 2` or unknown | `task` | `warning` | firing |
| `expiring` | `days_left <= 2` | `degradation` | `critical` | firing |
| `expired` | — | `outage` | `critical` | firing |
| `renewal_failed` | — | `outage` | `critical` | firing |
| `invalid` | — | `security` | `critical` | firing |
| `unreachable` | — | `outage` | `critical` | firing |
| `unexpected_issuance` | — | `security` | `warning` | notice |
| `ok` | — | — | — | resolved |

Setting `nature` on the source overrides the default nature mapping above.

## Self-hosted hooks

Store the token in a root-readable file (for example `/etc/alertfold/tls.token`, mode `600`).
Each example below posts normalized JSON to `POST /api/v1/events`. To sign requests instead
of sending a Bearer header, replace the `Authorization` header line with:

```sh
SIG="sha256=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$TOKEN" | awk '{print $NF}')"
curl -fsS --max-time 10 -H "Content-Type: application/json" \
  -H "X-Hub-Signature-256: $SIG" --data "$BODY" https://alerts.alertfold.com/api/v1/events
```

### certbot

Save `/etc/letsencrypt/renewal-hooks/deploy/alertfold.sh` (`chmod +x`) to resolve open
alerts on every successful renewal:

```sh
#!/bin/sh
set -euf

TOKEN="$(cat /etc/alertfold/tls.token)"
URL="https://alerts.alertfold.com/api/v1/events"
EXPIRES_RAW="$(openssl x509 -enddate -noout -in "$RENEWED_LINEAGE/fullchain.pem" | cut -d= -f2)"
EXPIRES_AT="$(date -u -d "$EXPIRES_RAW" +%Y-%m-%dT%H:%M:%SZ)"
ISSUER="$(openssl x509 -issuer -noout -in "$RENEWED_LINEAGE/fullchain.pem" | sed 's/^issuer= *//')"

# The failures are reported with the name of the certificate, and not with its domains.
CERT_NAME="$(basename "$RENEWED_LINEAGE")"

for DOMAIN in "$CERT_NAME" $RENEWED_DOMAINS; do
  BODY="$(jq -n \
    --arg domain "$DOMAIN" \
    --arg expires "$EXPIRES_AT" \
    --arg issuer "$ISSUER" \
    '{scope:"self_hosted",provider:"certbot",domain:$domain,port:443,status:"ok",expires_at:$expires,issuer:$issuer}')"
  curl -fsS --max-time 10 \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    --data "$BODY" "$URL" >/dev/null
done
```

For renewal failures, run this for each certificate, with its name in `certbot certificates`.
It says nothing if it works, as `certbot renew` also succeeds when it is too early to renew. The
deploy hook above closes the alert once there is a new certificate:

```sh
#!/bin/sh
set -eu
TOKEN="$(cat /etc/alertfold/tls.token)"
URL="https://alerts.alertfold.com/api/v1/events"
CERT_NAME="${1:?cert-name required}"

if certbot renew --cert-name "$CERT_NAME" --quiet; then
  exit 0
fi

BODY="$(jq -n --arg domain "$CERT_NAME" \
  '{scope:"self_hosted",provider:"certbot",domain:$domain,port:443,status:"renewal_failed"}')"
curl -fsS --max-time 10 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data "$BODY" "$URL" >/dev/null
```

### acme.sh

Pass `--reloadcmd` when issuing or installing a certificate to resolve alerts after renewal,
and wrap `acme.sh --renew -d "$DOMAIN"` per domain (rather than blaming a single fixed
domain for every failure in `--cron`):

```sh
#!/bin/sh
# Save as /usr/local/bin/acme-alertfold-hook.sh (chmod +x)
# Usage: acme.sh --install-cert -d shop.example.com \
#          --reloadcmd "/usr/local/bin/acme-alertfold-hook.sh ok shop.example.com"
set -eu

STATUS="${1:-ok}"
DOMAIN="${2:?domain required}"
TOKEN="$(cat /etc/alertfold/tls.token)"
URL="https://alerts.alertfold.com/api/v1/events"

BODY="$(jq -n --arg domain "$DOMAIN" --arg status "$STATUS" \
  '{scope:"self_hosted",provider:"acme.sh",domain:$domain,port:443,status:$status}')"
curl -fsS --max-time 10 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data "$BODY" "$URL" >/dev/null
```

Run this from cron. `acme.sh` exits with 2 when it is not yet time to renew, which is not a
failure:

```sh
#!/bin/sh
for DOMAIN in shop.example.com api.example.com; do
  acme.sh --renew -d "$DOMAIN" --home /root/.acme.sh
  CODE=$?
  if [ "$CODE" -ne 0 ] && [ "$CODE" -ne 2 ]; then
    /usr/local/bin/acme-alertfold-hook.sh renewal_failed "$DOMAIN"
  fi
done
```

### Caddy

Caddy manages renewals internally without shell hooks in its default configuration. Use
`alertfold check-tls` (below) to probe the live certificate served by Caddy every 6 to 12
hours, or post from a lightweight helper:

```sh
#!/bin/sh
set -eu

TOKEN="$(cat /etc/alertfold/tls.token)"
URL="https://alerts.alertfold.com/api/v1/events"
DOMAIN="shop.example.com"

EXPIRES_RAW="$( (echo | openssl s_client -servername "$DOMAIN" -connect "$DOMAIN:443" 2>/dev/null \
  | openssl x509 -enddate -noout | cut -d= -f2) || true)"

if [ -z "$EXPIRES_RAW" ]; then
  BODY="$(jq -n --arg domain "$DOMAIN" \
    '{scope:"self_hosted",provider:"caddy",domain:$domain,port:443,status:"unreachable",detail:"TLS connection failed"}')"
else
  EXPIRES_EPOCH="$(date -u -d "$EXPIRES_RAW" +%s)"
  NOW_EPOCH="$(date -u +%s)"
  EXPIRES_AT="$(date -u -d "@$EXPIRES_EPOCH" +%Y-%m-%dT%H:%M:%SZ)"
  DIFF_SECS="$(( EXPIRES_EPOCH - NOW_EPOCH ))"
  DAYS_LEFT="$(( DIFF_SECS / 86400 ))"

  if [ "$DIFF_SECS" -le 0 ]; then
    STATUS="expired"
  elif [ "$DAYS_LEFT" -le 14 ]; then
    STATUS="expiring"
  else
    STATUS="ok"
  fi

  BODY="$(jq -n \
    --arg domain "$DOMAIN" --arg status "$STATUS" \
    --arg expires "$EXPIRES_AT" --argjson days "$DAYS_LEFT" \
    '{scope:"self_hosted",provider:"caddy",domain:$domain,port:443,status:$status,expires_at:$expires,days_left:$days}')"
fi

curl -fsS --max-time 10 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data "$BODY" "$URL" >/dev/null
```

## Managed edge & KMS providers

Alertfold keeps its server binary free of provider SDKs. External edge and KMS services push
certificate events through tiny zero-dependency adapters in `integrations/tls/` that emit the
same normalized JSON.

Configure a dedicated source in `alertfold.toml` so alerts from managed providers never
share credentials with self-hosted hooks:

```toml
[[sources]]
name = "tls-managed"
kind = "tls"
token = { env = "ALERTFOLD_TLS_MANAGED_TOKEN" }
```

Test the endpoint with `curl`:

```sh
curl -fsS -X POST https://alerts.alertfold.com/api/v1/events \
  -H "Authorization: Bearer $ALERTFOLD_TLS_MANAGED_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "scope": "managed_kms",
    "provider": "aws-acm",
    "account_or_zone": "123456789012/eu-west-1",
    "domain": "api.example.com",
    "port": 443,
    "status": "expiring",
    "days_left": 14
  }'
```

| Provider | Scope | Adapter | Trigger |
|---|---|---|---|
| Cloudflare | `managed_edge` | [`cloudflare-worker.js`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/cloudflare-worker.js) | SSL/TLS and custom hostname notification webhooks (requires `WEBHOOK_SECRET` matched against `cf-webhook-auth`) |
| AWS ACM | `managed_kms` | [`aws-acm-lambda.mjs`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/aws-acm-lambda.mjs) + [`aws-acm-eventbridge.json`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/aws-acm-eventbridge.json) | EventBridge rule for expiring, expired, renewal-action, and `ACM Certificate Available` events |
| Azure Key Vault | `managed_kms` | [`azure-keyvault-adapter.mjs`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/azure-keyvault-adapter.mjs) | Event Grid `CertificateNearExpiry`, `CertificateExpired`, `CertificateNewVersionCreated` (set `CERT_DOMAIN_MAP` to map object names to hostnames) |
| GCP Certificate Manager | `managed_kms` | [`gcp-certmanager-adapter.mjs`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/gcp-certmanager-adapter.mjs) | Log Sink push of the `certificates_expiry` log, raw or Pub/Sub-wrapped |

Each adapter reads `ALERTFOLD_URL` and `ALERTFOLD_TLS_TOKEN`, and supports
`ALERTFOLD_USE_HMAC="true"` to sign payloads with `X-Hub-Signature-256`. Set
`ALERTFOLD_SOURCE` to the `name` of the source to send to `/api/v1/sources/{name}/events`,
which is needed if your proxy blocks `/api/v1/events`. The token is only sent over `https://`,
or to the same machine. In a private network, set `ALERTFOLD_ALLOW_HTTP="true"` to send it
without encryption. The Cloudflare
Worker requires `WEBHOOK_SECRET` (fails closed with `500` when unset). The Azure, GCP, and
CT log adapters can be imported as handlers or run directly as standalone HTTP servers
(`node integrations/tls/<adapter>.mjs`, listening on `PORT`, default `8080`).

The adapters for AWS, Azure, GCP and CT logs need
[`shared.mjs`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/shared.mjs) beside them: include it in what you deploy.

Without authentication, anyone who reaches an adapter can open and close your alerts. Set
`WEBHOOK_SECRET` and send it in the `x-webhook-secret` header. Cert Spotter can't send
headers of your own: put the secret in the URL of its webhook, as the password
(`https://certspotter:SECRET@ct.example.com/`). Pub/Sub can't send them either: leave the
GCP adapter without a secret, and behind something that checks the identity token of the
subscription.

For Cloudflare custom hostnames, only `deployment.succeeded` closes an alert: until then the
old certificate is still in use. Notifications that the Worker can't use are written to its
logs, and those about a certificate without a domain are answered with `422`.

ACM certificates are told apart by their ID, which `account_or_zone` has after the account
and the region. A renewal keeps it and closes the alert. If you replace a certificate with
another one instead, close the alert of the old one yourself.

GCP logs certificates that are about to expire or have expired, but nothing when they are
renewed. To close those alerts, send `status: "ok"` with the same `scope`, `provider`,
`account_or_zone`, `domain` and `port`.

## Certificate Transparency (`ct_log`)

To catch unexpected certificate issuances across your domains proactively, point a CT log
watcher (such as Certspotter) at [`ct-log-adapter.mjs`](https://github.com/AlertFold/alertfold/tree/main/integrations/tls/ct-log-adapter.mjs)
or post directly to a dedicated `kind = "tls"` source:

```toml
[[sources]]
name = "tls-ct"
kind = "tls"
token = { env = "ALERTFOLD_TLS_CT_TOKEN" }
```

```sh
curl -fsS -X POST https://alerts.alertfold.com/api/v1/events \
  -H "Authorization: Bearer $ALERTFOLD_TLS_CT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "scope": "ct_log",
    "provider": "certspotter",
    "account_or_zone": "example.com",
    "domain": "*.example.com",
    "port": 443,
    "status": "unexpected_issuance",
    "expires_at": "2030-04-01T00:00:00Z",
    "issuer": "Unknown CA",
    "fingerprint": "AA:BB:CC:DD"
  }'
```

Set `EXPECTED_ISSUERS` (comma-separated substrings, case-insensitive) on `ct-log-adapter.mjs`
to suppress routine renewals from CAs you expect.

## Edge cases

- **Wildcard domains (`*.example.com`)**: supported in pushed events and CT log alerts;
  `[[sources.checks]]` rejects wildcards because active probing dials a concrete hostname.
- **Multiple ports / SNI**: each `(scope, provider, domain, port)` tuple has its own key, so
  `443` and `8443` on the same hostname open and resolve independently.
- **Trailing dots**: `shop.example.com.` is normalized to `shop.example.com` so FQDN and bare
  names fold into the same alert.
- **Fast renewal**: sending `status: "ok"` immediately resolves an open `expiring`, `expired`,
  or `renewal_failed` alert without waiting for another scheduled probe.

## Active probing with `alertfold check-tls`

When `[[sources.checks]]` is configured on a `kind = "tls"` source, Alertfold can probe
those endpoints directly using its built-in TLS verifier (no external binaries required):

```sh
# Check once and print one line per endpoint (exits 1 if any cert is expired or invalid, or can't be reached)
alertfold check-tls --config alertfold.toml

# Check once and report normalized events to a running Alertfold server
alertfold check-tls --config alertfold.toml --once --url http://127.0.0.1:8080

# Run continuously every 6 hours until interrupted
alertfold check-tls --config alertfold.toml --interval 6 --url http://127.0.0.1:8080
```

Each probe verifies the full certificate chain with the platform trust store, extracts
`notAfter`, `issuer`, and the SHA-256 leaf fingerprint, and maps the result to `ok`,
`expiring` (when `days_left <= warn_days`), `expired`, `invalid`, or `unreachable` when the
connection fails before the certificate can be judged. An endpoint that can't be reached is
tried three times before it is reported. If a server requires a client certificate, only its
own certificate is judged.

When `--url` is passed, each result is posted to `POST URL/api/v1/sources/{name}/events` with
that source's token, and the command exits `0` once all reports are accepted. The `name` has to
be the same in the configuration of the server. Redirects aren't followed, so use the final
address. It has to be `https://`, except for the same machine. In a private network, add
`--allow-http` to send the token without encryption.
