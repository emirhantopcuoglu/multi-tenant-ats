# Ats

A multi-tenant applicant tracking system. Companies post jobs, move applications through a hiring
pipeline and schedule interviews. Candidates use one account to apply to any company and follow
their applications.

Still in development.

## Stack

- .NET 9, ASP.NET Core, EF Core on PostgreSQL
- RabbitMQ (MassTransit), MongoDB, Redis, MinIO, Hangfire
- React 19, Vite and Tailwind in `src/Ats.Web`
- Serilog, OpenTelemetry, Prometheus and Grafana

The backend is a modular monolith. Each module in `src/Modules` (Tenants, Jobs, Applications,
Interviews, CandidateAccounts, Notifications) has its own Domain, Application, Infrastructure and Api
projects and its own database schema. Modules talk through ports in `src/Shared` or through events
on the bus.

## Running locally

You need the .NET 9 SDK, Node 20.19+ and Docker.

Start the infrastructure:

```bash
docker compose up -d
```

Create the certificate the API encrypts its DataProtection keys with (once, pick any password):

```bash
DATA_PROTECTION_CERT_PASSWORD=<password> bash scripts/new-dataprotection-cert.sh
```

Set the API secrets once:

```bash
cd src/Ats.Api
dotnet user-secrets set "Jwt:Secret" "<at least 32 random characters>"
dotnet user-secrets set "DataProtection:CertificatePath" "../../secrets/dataprotection.pfx"
dotnet user-secrets set "DataProtection:CertificatePassword" "<password>"
dotnet user-secrets set "FileStorage:AccessKey" "minioadmin"
dotnet user-secrets set "FileStorage:SecretKey" "minioadmin"
dotnet user-secrets set "Llm:ApiKey" "<Groq API key>"  # optional, for CV parsing
```

The API checks its required settings at startup and refuses to start, naming the missing ones.
Locally, `appsettings.Development.json` and the secrets above cover them all.

The API doesn't migrate on startup, so apply the migrations first:

```bash
dotnet run --project src/Ats.Api -- migrate
```

Run the API (http://localhost:5236) and the web app (http://localhost:5173):

```bash
dotnet run --project src/Ats.Api
cd src/Ats.Web && npm install && npm run dev
```

Emails go to Mailpit at http://localhost:8025.

### Everything in Docker

Create the certificate as above, copy `.env.example` to `.env`, set `JWT_SECRET` and
`DATA_PROTECTION_CERT_PASSWORD`, then:

```bash
docker compose --profile app up -d --build
```

This runs the migrations, then the API on http://localhost:5236 and the web app on
http://localhost:8080.

### Demo data

With the Docker stack up and an empty database, this fills it through the API with a fictional company,
four jobs and four candidates at different stages (it needs only Python 3, and takes a few minutes because
the sign-up endpoints are rate limited):

```bash
python tools/demo-seed/seed.py
```

| Who | Sign in at | Email | Password |
|---|---|---|---|
| Company admin (Kuzey Yazılım) | /login | selin.kaya@kuzey.example.test | Kuzey!Demo2026 |
| Candidate with a profile, a CV, an interview | /candidate/login | deniz.aksoy@example.test | Deniz!Demo2026 |
| Rejected candidate | /candidate/login | ece.tan@example.test | Ece!Demo2026 |
| Hired candidate | /candidate/login | mert.yildiz@example.test | Mert!Demo2026 |
| Candidate who withdrew one application | /candidate/login | zeynep.arslan@example.test | Zeynep!Demo2026 |

The CVs are analysed only when `LLM_API_KEY` is set for the API. `DEMO_API_URL`, `DEMO_WEB_URL` and
`DEMO_MAILPIT_URL` point the script at another setup.

## Tests

```bash
dotnet test tests/Ats.UnitTests
dotnet test tests/Ats.ArchitectureTests
dotnet test tests/Ats.IntegrationTests   # needs Docker (Testcontainers)
cd src/Ats.Web && npm test
```

End-to-end tests drive a browser against the app running in Docker, with Mailpit for the mail:

```bash
PER_IP_PERMIT_LIMIT=1000 docker compose --profile app up -d --build api web
cd src/Ats.Web && npx playwright install chromium && npm run e2e
```

The load test runs k6 in Docker against the public pages. Raise the public limit first, since every request
comes from one IP:

```bash
PUBLIC_READ_PERMIT_LIMIT=1000000 docker compose --profile app up -d --build api
docker run --rm -i -e BASE_URL=http://host.docker.internal:5236 grafana/k6:2.3.0 run - < tests/load/public-feed.js
```

It fails if more than 1% of requests fail or the 95th percentile goes over 500 ms. On a laptop with the dev
data (39 jobs, 70 companies), 50 users gave about 116 requests a second at a 28 ms 95th percentile.

## Deploying

The whole stack runs on one Linux server with Docker, using `docker-compose.prod.yml` on top of the
base file. Caddy is the only service open to the internet: it serves the web app on the domain, the API
on `api.<domain>` and the signed CV links on `files.<domain>`, with Let's Encrypt certificates and HTTP
redirected to HTTPS. The databases have no published port, and the dashboards listen on the server's
loopback only.

This is set up for a demo with made-up data: there are no backups and no rollback beyond checking out
an older commit.

### Server

- A Linux VM with at least 4 GB of RAM, for example Oracle Cloud's Always Free Ampere VM. Every image
  in the stack has an ARM build.
- Docker with Compose 2.24.4 or later.
- TCP 80 and 443 and UDP 443 open to the internet. On Oracle Cloud that is an ingress rule in the
  VCN's security list.
- A domain, or a free subdomain such as DuckDNS, pointing at the server together with its `api.` and
  `files.` subdomains.

### First start

On the server:

```bash
git clone <this repository> ats && cd ats
cp .env.prod.example .env    # set SITE_DOMAIN and every password
DATA_PROTECTION_CERT_PASSWORD=<the same value as in .env> bash scripts/new-dataprotection-cert.sh
docker compose up -d --build
```

`.env` points Compose at both files and the app profile, so plain `docker compose` commands work. The
migrations run before the API starts, and Caddy gets the certificates as it starts.

### Demo data and mail

While `SMTP_HOST` is empty, mail goes to Mailpit, where the seed script reads the confirmation links.
Fill the database first, from your own machine with a tunnel to Mailpit open
(`ssh -L 8025:localhost:8025 <user>@<server>`):

```bash
DEMO_API_URL=https://api.<domain> DEMO_WEB_URL=https://<domain> python tools/demo-seed/seed.py
```

Then set the `SMTP_*` values in `.env` to a mail provider with a free tier (Brevo, Mailjet and others
take port 587 with STARTTLS) and run `docker compose up -d`, which restarts the API with them.

### Dashboards

They are reached through an SSH tunnel, for example:

```bash
ssh -L 3000:localhost:3000 -L 8081:localhost:8081 <user>@<server>
```

| Port | Dashboard |
|---|---|
| 3000 | Grafana (`admin` / `GRAFANA_ADMIN_PASSWORD`) |
| 8081 | Seq logs |
| 16686 | Jaeger traces |
| 9090 | Prometheus |
| 15672 | RabbitMQ (`RABBITMQ_USER` / `RABBITMQ_PASSWORD`) |
| 9001 | MinIO console (`MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`) |
| 8025 | Mailpit |

### Updating

```bash
git pull && docker compose up -d --build
```

Caddy reads its file only when it starts, so run `docker compose restart caddy` too when
`infra/caddy/Caddyfile` has changed.
