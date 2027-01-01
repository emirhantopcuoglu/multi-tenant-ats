# Development

## Running from source

You need Docker, the .NET 9 SDK and Node 20.19+. Create the certificate the API encrypts its keys with
(once, any password):

```bash
DATA_PROTECTION_CERT_PASSWORD=<password> bash scripts/new-dataprotection-cert.sh
```

Start the infrastructure, set the API secrets once, migrate, then run:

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

The API refuses to start while a required setting is missing and names it. The API reference is at
http://localhost:5236/scalar, only when running from source. Mail goes to Mailpit at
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
dotnet test tests/Ats.IntegrationTests       # needs Docker
dotnet test tests/Ats.Api.IntegrationTests   # needs Docker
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
