<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" alt="atStep" width="260">
</picture>

[Türkçe](README.md) · **English**

atStep is an applicant tracking system where many companies hire in the same application. Companies post
jobs, move applications through the stages and schedule interviews. Candidates apply to any company with
one account and see which stage each application is in.

The companies and people in the screenshots are made up, and the screenshots show the Turkish interface.

![atStep on a laptop, a tablet and a phone](docs/screenshots/cover.png)

## Screenshots

| Job search | Application tracking (candidate) |
|---|---|
| ![Job search](docs/screenshots/job-search.png) | ![Application tracking (candidate)](docs/screenshots/application-tracking.png) |

| Applications board (company) | Company page |
|---|---|
| ![Applications board (company)](docs/screenshots/applications-board.png) | ![Company page](docs/screenshots/company-page.png) |

| Video interview | Dark theme |
|---|---|
| ![Video interview](docs/screenshots/interview-call.png) | ![Dark theme](docs/screenshots/dark-theme.png) |

## Features

**Candidates**
- Search jobs by country, city, work arrangement and experience level
- See every stage an application went through, and when the company opened the profile and the CV
- Withdraw an application, freeze or delete the account

**Companies**
- Job management, applications as a table or a board, candidate search
- AI summary of a CV, with the job requirements it meets and misses
- Interview scheduling, reminders and feedback
- Team invitations and role-based permissions
- A response badge for companies that answer at least 75% of their applications

**Both**
- Video interviews in the browser for up to four people, with screen sharing and chat
- Turkish and English interface, light and dark theme, screens that fit a phone

## Stack

| Layer | Used |
|---|---|
| Backend | .NET 9, ASP.NET Core, EF Core, MassTransit, SignalR, Hangfire |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query |
| Data | PostgreSQL, MongoDB, Redis, MinIO |
| Messaging and calls | RabbitMQ, WebRTC, coturn |
| Monitoring | Serilog, Seq, OpenTelemetry, Jaeger, Prometheus, Grafana |
| Tests | xUnit, Vitest, Playwright, k6 |

## Architecture

The backend is a modular monolith: it runs as one application, split into six modules inside. Each module
has its own Domain, Application, Infrastructure and Api projects and its own database schema.

```mermaid
flowchart LR
    Web[React app] -->|REST, SignalR| Api[ASP.NET Core API]
    Api --> Modules[Tenants, Jobs, Applications,<br/>Interviews, CandidateAccounts, Notifications]
    Modules --> Postgres[(PostgreSQL)]
    Modules --> Mongo[(MongoDB)]
    Modules --> Redis[(Redis)]
    Modules --> Minio[(MinIO)]
    Modules <-->|events| Rabbit[[RabbitMQ]]
```

- **Module boundaries:** Modules don't access each other directly; they talk through the interfaces in
  `src/Shared` and through events. Architecture tests check this on every PR.
- **Tenant isolation:** EF Core query filters keep a company from seeing another company's data.
- **No lost events:** Application events are saved in the same database transaction as the application
  (outbox). If RabbitMQ is down, they are sent later.
- **CV processing:** PDFs are read in a separate process, so a broken file can't bring the API down.
- **Call privacy:** Call traffic goes through coturn, so participants don't see each other's IP address.

## Running

You need Docker, and Python 3 for the demo data.

1. Copy `.env.example` to `.env`. Fill in `JWT_SECRET` (32+ characters) and
   `DATA_PROTECTION_CERT_PASSWORD`.
2. Create the certificate with the same password and start the app:

```bash
DATA_PROTECTION_CERT_PASSWORD=<password> bash scripts/new-dataprotection-cert.sh
docker compose --profile app up -d --build
python tools/demo-seed/seed.py   # optional, demo data
```

| Address | What |
|---|---|
| http://localhost:8080 | Web app |
| http://localhost:5236 | API |
| http://localhost:8025 | Sent mail (Mailpit) |

The demo sign-ins are written to `secrets/demo-accounts-<api host>.txt`. CV analysis needs `LLM_API_KEY`
in `.env` (a free Groq key is enough).

Running from source and more on the demo data: [docs/development.md](docs/development.md)

## Tests

```bash
dotnet test tests/Ats.UnitTests
dotnet test tests/Ats.ArchitectureTests
dotnet test tests/Ats.IntegrationTests       # needs Docker
dotnet test tests/Ats.Api.IntegrationTests   # needs Docker
cd src/Ats.Web && npm install && npm test
```

End-to-end and load tests: [docs/development.md](docs/development.md)

## Deploying

Runs on one Linux server with Docker Compose and Caddy: [docs/deployment.md](docs/deployment.md)
