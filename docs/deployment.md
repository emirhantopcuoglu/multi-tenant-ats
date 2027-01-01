# Deployment

The stack runs on one Linux server with `docker-compose.prod.yml` on top of the base file. Caddy serves
the web app on the domain, the API on `api.<domain>` and signed CV links on `files.<domain>`, with
Let's Encrypt certificates. The only other public service is coturn on port 3478, which relays interview
calls. Databases have no published port; dashboards listen on the server's loopback.

It is meant for a demo: no backups, no rollback.

## Requirements

- A Linux VM with 4 GB+ RAM (Oracle Cloud's free Ampere VM works; every image has an ARM build)
- Docker with Compose 2.24.4+
- TCP 80/443, UDP 443 and TCP/UDP 3478 open
- The domain and its `api.` and `files.` subdomains pointing at the server

## Install

On the server:

```bash
git clone <this repository> ats && cd ats
cp .env.prod.example .env    # set SITE_DOMAIN and every password
DATA_PROTECTION_CERT_PASSWORD=<the value in .env> bash scripts/new-dataprotection-cert.sh
docker compose up -d --build
```

## Demo data and mail

While `SMTP_HOST` is empty, mail goes to Mailpit, and the seed script reads confirmation links from
there. So seed first, from your machine, with a tunnel open:

```bash
ssh -L 8025:localhost:8025 <user>@<server>
```

In a second terminal:

```bash
DEMO_API_URL=https://api.<domain> DEMO_WEB_URL=https://<domain> python tools/demo-seed/seed.py
```

Then fill the `SMTP_*` values in `.env` (most providers take port 587 with STARTTLS) and run
`docker compose up -d`.

## Dashboards

Open an SSH tunnel to the same port. They sign in with the values in `.env` (Grafana's user is `admin`).

| Dashboard | Port |
|---|---|
| Grafana | 3000 |
| Seq | 8081 |
| Jaeger | 16686 |
| Prometheus | 9090 |
| RabbitMQ | 15672 |
| MinIO console | 9001 |
| Mailpit | 8025 |

## Updating

```bash
git pull && docker compose up -d --build
```

If a file under `infra/` changed, also restart its service, e.g. after a Caddyfile edit:

```bash
docker compose restart caddy
```
