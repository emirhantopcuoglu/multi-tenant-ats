<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" alt="" width="260">
</picture>

# atStep

A multi-tenant applicant tracking system. Companies post jobs, move applications through a hiring
pipeline and schedule interviews. Candidates use one account to apply to any company and follow their
applications.

**Stack:** .NET 9, ASP.NET Core, EF Core on PostgreSQL, RabbitMQ (MassTransit), MongoDB, Redis, MinIO,
Hangfire; React 19, Vite and Tailwind in `src/Ats.Web`; Serilog, OpenTelemetry, Prometheus and Grafana.

The backend is a modular monolith. Each module in `src/Modules` has its own Domain, Application,
Infrastructure and Api projects and its own database schema; modules talk through ports in `src/Shared`
or through events on the bus.

## Running locally

You need Docker, and for running from source the .NET 9 SDK and Node 20.19+. Both ways need the
certificate the API encrypts its keys with (once, any password):

```bash
DATA_PROTECTION_CERT_PASSWORD=<password> bash scripts/new-dataprotection-cert.sh
```

**All in Docker:** copy `.env.example` to `.env`, set `JWT_SECRET` (32+ characters) and
`DATA_PROTECTION_CERT_PASSWORD`, then run `docker compose --profile app up -d --build`. The web app is on
http://localhost:8080, the API on http://localhost:5236.

**From source:** start the infrastructure, set the API secrets once, migrate, then run:

```bash
docker compose up -d
cd src/Ats.Api
dotnet user-secrets set "Jwt:Secret" "<32+ random characters>"
dotnet user-secrets set "DataProtection:CertificatePath" "../../secrets/dataprotection.pfx"
dotnet user-secrets set "DataProtection:CertificatePassword" "<password>"
dotnet user-secrets set "FileStorage:AccessKey" "minioadmin"
dotnet user-secrets set "FileStorage:SecretKey" "minioadmin"
dotnet user-secrets set "Llm:ApiKey" "<Groq API key>"   # optional, for CV parsing
cd ../..
dotnet run --project src/Ats.Api -- migrate
dotnet run --project src/Ats.Api                      # http://localhost:5236
cd src/Ats.Web && npm install && npm run dev          # second terminal, http://localhost:5173
```

The API refuses to start while a required setting is missing and names it. Mail goes to Mailpit at
http://localhost:8025.

## Demo data

`python tools/demo-seed/seed.py` fills the stack through the API with fictional companies, jobs and
candidates at different stages. The data comes in sets, and a set whose first company already exists is
skipped, so a later run adds only what is missing. It takes a few minutes because sign-ups are rate
limited. Each run makes random passwords and adds the sign-ins to `secrets/demo-accounts-<api host>.txt`,
which git ignores. The script reads confirmation links from Mailpit; `DEMO_API_URL`, `DEMO_WEB_URL` and
`DEMO_MAILPIT_URL` point it at another setup.

The history set adds four companies with five months of hiring and about 140 applications. It needs a
higher per-IP limit and moves its dates back in the databases with `docker exec`:

```bash
PER_IP_PERMIT_LIMIT=1000 docker compose --profile app up -d api
python tools/demo-seed/seed.py
docker compose --profile app up -d api
```

## Tests

```bash
dotnet test tests/Ats.UnitTests
dotnet test tests/Ats.ArchitectureTests
dotnet test tests/Ats.IntegrationTests   # needs Docker
cd src/Ats.Web && npm test
```

End-to-end tests run a browser against the Docker stack and restart its relay and API at the end; the load
test runs k6 against the public pages and fails above 1% errors or a 500 ms 95th percentile. Both send
everything from one IP, so they raise the rate limits:

```bash
PER_IP_PERMIT_LIMIT=1000 SESSION_REFRESH_PERMIT_LIMIT=1000 INTERVIEW_MINIMUM_LEAD_MINUTES=0 \
  docker compose --profile app up -d --build api web coturn
cd src/Ats.Web && npx playwright install chromium && npm run e2e

PUBLIC_READ_PERMIT_LIMIT=1000000 docker compose --profile app up -d --build api
docker run --rm -i -e BASE_URL=http://host.docker.internal:5236 grafana/k6:2.3.0 run - < tests/load/public-feed.js
```

## Deploying

The stack runs on one Linux server with `docker-compose.prod.yml` on top of the base file. Caddy serves
the web app on the domain, the API on `api.<domain>` and signed CV links on `files.<domain>`, with
Let's Encrypt certificates. The only other public service is coturn on port 3478, which relays interview
calls. Databases have no published port; dashboards listen on the server's loopback. It is meant for a
demo: no backups, no rollback.

You need a Linux VM with 4 GB+ RAM (Oracle Cloud's free Ampere VM works; every image has an ARM build),
Docker with Compose 2.24.4+, TCP 80/443, UDP 443 and TCP/UDP 3478 open, and the domain plus its `api.`
and `files.` subdomains pointing at the server. Then, on the server:

```bash
git clone <this repository> ats && cd ats
cp .env.prod.example .env    # set SITE_DOMAIN and every password
DATA_PROTECTION_CERT_PASSWORD=<the value in .env> bash scripts/new-dataprotection-cert.sh
docker compose up -d --build
```

While `SMTP_HOST` is empty, mail goes to Mailpit, so seed first from your machine with a tunnel open
(`ssh -L 8025:localhost:8025 <user>@<server>`):
`DEMO_API_URL=https://api.<domain> DEMO_WEB_URL=https://<domain> python tools/demo-seed/seed.py`.
Then fill the `SMTP_*` values in `.env` (most providers take port 587 with STARTTLS) and run
`docker compose up -d`.

Dashboards are reached through SSH tunnels to the same ports: Grafana 3000, Seq 8081, Jaeger 16686,
Prometheus 9090, RabbitMQ 15672, MinIO console 9001, Mailpit 8025. They sign in with the values in
`.env` (Grafana's user is `admin`).

To update, run `git pull && docker compose up -d --build`, plus `docker compose restart <service>` for
a service whose files under `infra/` changed, e.g. `caddy` after a Caddyfile edit.
