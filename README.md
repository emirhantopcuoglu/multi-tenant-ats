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
