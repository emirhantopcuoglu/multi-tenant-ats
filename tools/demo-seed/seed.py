"""Fills a fresh stack with a fictional company, its jobs and candidates, through the real API.

Every person, company and CV here is made up. The passwords are not: each run makes random ones and saves
them to secrets/demo-accounts-<api host>.txt, which git ignores. Confirmation links are read from Mailpit,
so mail must still be going there. Run it once on an empty database; a second run stops early.

    python tools/demo-seed/seed.py
"""
import base64
import json
import os
import re
import secrets
import string
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

API = os.environ.get("DEMO_API_URL", "http://localhost:5236")
WEB = os.environ.get("DEMO_WEB_URL", "http://localhost:8080")
MAILPIT = os.environ.get("DEMO_MAILPIT_URL", "http://localhost:8025")

# Whole seconds, to compare with Mailpit's timestamps.
STARTED_AT = datetime.now(timezone.utc).replace(microsecond=0)

# The sign-in and sign-up endpoints allow a few requests per minute from one address.
RATE_LIMIT_RETRIES = 10
RATE_LIMIT_WAIT_SECONDS = 15

SECRETS_DIR = Path(__file__).resolve().parents[2] / "secrets"
PASSWORD_LENGTH = 20
SYMBOLS = "!#%+-=?@"

COMPANY = {
    "label": "Company admin", "companyName": "Pergel Yazılım", "slug": "pergel-yazilim",
    "email": "derya.koc@pergel.example.test", "firstName": "Derya", "lastName": "Koç", "preferredLanguage": "tr",
}

JOBS = [
    {"key": "backend", "publish": True, "title": "Backend Geliştirici (.NET)", "department": "Mühendislik",
     "city": "Istanbul", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Senior",
     "workArrangement": "Hybrid", "salaryMin": 110000, "salaryMax": 145000, "salaryCurrency": "TRY",
     "description": "Proje ve şantiye takip uygulamamızın API'lerini geliştirecek bir backend geliştirici arıyoruz.\n\n"
                    "Gereksinimler:\n- C# ve ASP.NET Core ile en az 5 yıl deneyim\n- PostgreSQL ve EF Core\n"
                    "- Arka plan işleri ve mesaj kuyrukları\n\nHaftada üç gün İstanbul ofisindeyiz."},
    {"key": "frontend", "publish": True, "title": "Frontend Geliştirici (React)", "department": "Mühendislik",
     "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
     "workArrangement": "Remote", "salaryMin": 75000, "salaryMax": 100000, "salaryCurrency": "TRY",
     "description": "Proje planlama ekranlarımızı React ve TypeScript ile geliştirecek bir ekip arkadaşı arıyoruz.\n\n"
                    "Gereksinimler:\n- React ve TypeScript ile en az 3 yıl deneyim\n- Tablo ve grafik ağırlıklı arayüz tecrübesi\n\n"
                    "Tamamen uzaktan çalışıyoruz."},
    {"key": "data", "publish": True, "title": "Veri Analisti", "department": "Veri",
     "city": "Ankara", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
     "workArrangement": "OnSite", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
     "description": "Müşterilerimizin proje maliyet raporlarını hazırlayacak bir veri analisti arıyoruz.\n\n"
                    "Gereksinimler:\n- SQL ve Python\n- Raporlama ve görselleştirme araçları\n- PostgreSQL"},
    {"key": "intern", "publish": False, "title": "Yazılım Stajyeri", "department": "Mühendislik",
     "city": "Istanbul", "country": "Turkey", "employmentType": "Internship", "experienceLevel": "Junior",
     "workArrangement": "Hybrid", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
     "description": "Yaz dönemi için yazılım stajyeri arıyoruz. Taslak, henüz yayında değil."},
]

# The candidate to sign in as: a profile, a CV on the account, two applications and an interview. The CV
# text is Latin-1 only, as the generated PDF's font can't show the other Turkish letters.
CANDIDATE = {
    "label": "Candidate with a profile, a CV and an interview",
    "email": "baran.ergin@example.test", "firstName": "Baran", "lastName": "Ergin",
    "profile": {"phoneNumber": "+905550004411", "country": "Turkey", "city": "Eskisehir", "birthDate": "1995-09-03"},
    "cv": ["Baran Ergin", "Backend Developer - Eskisehir, Turkey", "baran.ergin@example.test", "",
           "SUMMARY", "Backend developer with 7 years of experience building .NET services and APIs.", "",
           "EXPERIENCE", "Senior Software Engineer, Kumsal Lojistik (2021 - present)",
           "- Built shipment tracking APIs with ASP.NET Core and PostgreSQL.",
           "- Moved nightly batch jobs to a message queue and cut report delays by half.",
           "Software Engineer, Dortyol Bilisim (2018 - 2021)",
           "- Wrote REST APIs with .NET Core and Entity Framework Core.", "",
           "EDUCATION", "BSc Computer Engineering, Yesilvadi Technical University, 2018", "",
           "SKILLS", "C#, .NET, ASP.NET Core, PostgreSQL, Redis, RabbitMQ, Docker, TypeScript"],
    "applications": [
        ("backend", "Merhaba, 7 yıldır .NET ve PostgreSQL ile takip sistemleri geliştiriyorum. "
                    "Pergel'in proje takip ürününde çalışmak isterim."),
        ("frontend", "Ağırlıklı olarak backend çalışsam da TypeScript ile arayüz de geliştirdim."),
    ],
}

REJECTED = {
    "label": "Rejected candidate",
    "email": "ipek.sezer@example.test", "firstName": "İpek", "lastName": "Sezer",
    "cv": ["Ipek Sezer", "Frontend Developer - Ankara", "", "EXPERIENCE",
           "Frontend Developer, Papatya Dijital (2020 - present)", "- React, TypeScript, Tailwind CSS", "",
           "EDUCATION", "BSc Software Engineering, Karadere University, 2020", "",
           "SKILLS", "React, TypeScript, JavaScript, CSS, Vite, Vitest"],
    "applications": [("backend", "Merhaba, backend tarafına geçmek istiyorum.")],
}

HIRED = {
    "label": "Hired candidate",
    "email": "kaan.duman@example.test", "firstName": "Kaan", "lastName": "Duman",
    "cv": ["Kaan Duman", "Data Analyst - Ankara", "", "EXPERIENCE",
           "Data Analyst, Bereket Analitik (2019 - present)", "- SQL and Python reports for 40 regional offices",
           "- Built a cost dashboard used by the finance team", "",
           "EDUCATION", "BSc Statistics, Sahil University, 2019", "",
           "SKILLS", "SQL, Python, pandas, PostgreSQL, reporting"],
    "applications": [("data", "Proje maliyet raporları hazırladım, bu ilan tam bana göre.")],
}

WITHDRAWN = {
    "label": "Candidate who withdrew an application",
    "email": "nehir.aydin@example.test", "firstName": "Nehir", "lastName": "Aydın",
    "cv": ["Nehir Aydin", "UX Designer - Izmir", "", "EXPERIENCE",
           "UX Designer, Lale Tasarim (2017 - present)", "- Dashboards and design systems for B2B products", "",
           "EDUCATION", "BA Visual Communication Design, Ilgaz University, 2017", "",
           "SKILLS", "Figma, user research, prototyping, design systems"],
    "applications": [("frontend", "Arayüz tasarımı tarafında katkı verebilirim."),
                     ("data", "Raporların görselleştirilmesiyle ilgileniyorum.")],
}

OTHERS = [REJECTED, HIRED, WITHDRAWN]


def call(method, path, body=None, token=None, form=None):
    headers = {}
    data = None
    if form is not None:
        data, headers["Content-Type"] = multipart(form)
    elif body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    url = path if path.startswith("http") else API + path
    for _ in range(RATE_LIMIT_RETRIES):
        request = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.status, parse(response.read().decode())
        except urllib.error.HTTPError as error:
            if error.code != 429:
                return error.code, parse(error.read().decode())
            # The header rounds down to 0 in the window's last second, which would spend every retry at once.
            wait = max(int(error.headers.get("Retry-After") or 0), RATE_LIMIT_WAIT_SECONDS)
            print(f"  rate limited, waiting {wait}s", flush=True)
            time.sleep(wait)
    raise SystemExit(f"{method} {path} kept hitting the rate limit")


def multipart(form):
    boundary = uuid.uuid4().hex
    parts = []
    for name, value in form.items():
        if isinstance(value, tuple):
            filename, content, content_type = value
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'
                         f"Content-Type: {content_type}\r\n\r\n".encode() + content + b"\r\n")
        elif value is not None:
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    return b"".join(parts) + f"--{boundary}--\r\n".encode(), f"multipart/form-data; boundary={boundary}"


def parse(text):
    return json.loads(text) if text and text.lstrip()[:1] in "[{" else text


def ok(result, what):
    status, payload = result
    if status >= 400:
        raise SystemExit(f"{what} failed: {status} {str(payload)[:300]}")
    return payload


# Mails from an earlier run to the same address are skipped, since their links point at data that is gone.
# Mailpit returns the body decoded, so quoted-printable Turkish mails need nothing extra.
def latest_link(email, prefix):
    for _ in range(40):
        query = urllib.parse.urlencode({"query": f'to:"{email}"'})
        _, found = call("GET", f"{MAILPIT}/api/v1/search?{query}")
        for item in found.get("messages", []):
            if sent_at(item["Created"]) < STARTED_AT:
                continue
            _, message = call("GET", f"{MAILPIT}/api/v1/message/{item['ID']}")
            body = message["HTML"]
            match = re.search(re.escape(prefix) + r'[^"\s<]+', body)
            if match:
                return match.group(0).replace("&amp;", "&")
        time.sleep(0.5)
    raise SystemExit(f"no mail with {prefix} for {email} in Mailpit")


# Mailpit can write nanoseconds, which datetime can't read, so only the seconds and the offset are kept.
def sent_at(created):
    match = re.match(r"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d+)?(Z|[+-]\d\d:\d\d)?", created)
    offset = (match.group(2) or "Z").replace("Z", "+00:00")
    return datetime.fromisoformat(match.group(1) + offset)


def query_param(link, name):
    return urllib.parse.parse_qs(urllib.parse.urlparse(link).query)[name][0]


def user_id(token):
    payload = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))["sub"]


# A one-page PDF with real text, so the CV parser has something to read.
def make_pdf(lines):
    def escape(text):
        return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    content = "BT /F1 11 Tf 56 790 Td 15 TL\n" + "".join(f"({escape(line)}) Tj T*\n" for line in lines) + "ET"
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        f"<< /Length {len(content)} >>\nstream\n{content}\nendstream",
    ]
    out = b"%PDF-1.4\n"
    offsets = []
    for number, body in enumerate(objects, 1):
        offsets.append(len(out))
        out += f"{number} 0 obj\n{body}\nendobj\n".encode("latin-1")
    xref = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    out += "".join(f"{offset:010d} 00000 n \n" for offset in offsets).encode()
    out += f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    return out


def cv_file(person):
    return (f"{person['email'].split('@')[0].replace('.', '-')}-cv.pdf", make_pdf(person["cv"]), "application/pdf")


# Company sign-up wants an upper and a lower case letter, a digit and a symbol.
def new_password():
    alphabet = string.ascii_letters + string.digits + SYMBOLS
    while True:
        password = "".join(secrets.choice(alphabet) for _ in range(PASSWORD_LENGTH))
        if (any(c.islower() for c in password) and any(c.isupper() for c in password)
                and any(c.isdigit() for c in password) and any(c in SYMBOLS for c in password)):
            return password


# One file per API, so seeding a server doesn't overwrite the local stack's sign-ins. Readable by the
# owner only where the file system supports it.
def save_sign_ins():
    SECRETS_DIR.mkdir(exist_ok=True)
    path = SECRETS_DIR / f"demo-accounts-{urllib.parse.urlparse(API).netloc.replace(':', '-')}.txt"
    lines = [f"Demo sign-ins for {API}, made {STARTED_AT:%Y-%m-%d}.", ""]
    for person, page in [(COMPANY, "/login")] + [(p, "/candidate/login") for p in [CANDIDATE, *OTHERS]]:
        lines += [person["label"], f"  {WEB}{page}", f"  {person['email']}", f"  {person['password']}", ""]
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as file:
        file.write("\n".join(lines))
    return path


def company_session():
    ok(call("POST", "/api/v1/auth/register", {k: v for k, v in COMPANY.items() if k != "label"}), "company sign-up")
    link = latest_link(COMPANY["email"], f"{WEB}/confirm-email")
    ok(call("POST", "/api/v1/auth/confirm-email",
            {"userId": query_param(link, "userId"), "token": query_param(link, "token")}), "company email confirmation")
    return ok(call("POST", "/api/v1/auth/login", {"email": COMPANY["email"], "password": COMPANY["password"]}),
              "company sign-in")["accessToken"]


def candidate_session(person):
    token = ok(call("POST", "/api/v1/candidate/auth/register", {
        "email": person["email"], "password": person["password"], "firstName": person["firstName"],
        "lastName": person["lastName"], "preferredLanguage": "tr", "acceptedConsent": True}),
        f"{person['firstName']} sign-up")["accessToken"]
    link = latest_link(person["email"], f"{WEB}/candidate/verify-email")
    ok(call("POST", "/api/v1/candidate/auth/verify-email", {"token": query_param(link, "token")}, token),
       f"{person['firstName']} email verification")
    return token


def already_seeded():
    status, _ = call("GET", f"/public/companies/{COMPANY['slug']}")
    return status == 200


def create_jobs(company):
    jobs = {}
    for job in JOBS:
        body = {k: v for k, v in job.items() if k not in ("key", "publish")}
        created = ok(call("POST", "/api/v1/jobs", body, company), f"create job {job['key']}")
        if job["publish"]:
            ok(call("POST", f"/api/v1/jobs/{created['id']}/publish", token=company), f"publish job {job['key']}")
        detail = ok(call("GET", f"/api/v1/jobs/{created['id']}", token=company), "job detail")
        jobs[job["key"]] = {"id": created["id"], "slug": detail["slug"]}
    return jobs


def apply(token, jobs, job_key, cover_letter, cv=None, phone=None):
    form = {"Phone": phone, "CoverLetter": cover_letter}
    if cv is not None:
        form["Cv"] = cv
    path = f"/{COMPANY['slug']}/jobs/{urllib.parse.quote(jobs[job_key]['slug'])}/apply"
    return ok(call("POST", path, token=token, form=form), f"apply to {job_key}")


def move_through_pipeline(company, jobs, interviewer_id):
    applications = ok(call("GET", "/api/v1/applications?pageSize=100", token=company), "list applications")["items"]

    def application_of(job_key, email):
        return next(a["id"] for a in applications if a["jobId"] == jobs[job_key]["id"] and a["candidateEmail"] == email)

    def stage(job_key, name):
        stages = ok(call("GET", f"/api/v1/jobs/{jobs[job_key]['id']}/stages", token=company), "stages")
        return next(s["id"] for s in stages if s["name"] == name)

    # Backend: opened, screened and invited to a technical interview in three days.
    interviewed = application_of("backend", CANDIDATE["email"])
    call("GET", f"/api/v1/applications/{interviewed}", token=company)
    ok(call("POST", f"/api/v1/applications/{interviewed}/move-stage",
            {"targetStageId": stage("backend", "Screening")}, company), "move to screening")
    when = (datetime.now(timezone.utc) + timedelta(days=3)).replace(hour=8, minute=0, second=0, microsecond=0)
    ok(call("POST", "/api/v1/interviews", {
        "applicationId": interviewed, "type": "Technical", "scheduledAtUtc": when.isoformat().replace("+00:00", "Z"),
        "durationMinutes": 60, "interviewerUserIds": [interviewer_id], "notes": "API tasarımı ve veritabanı soruları."},
        company), "schedule the interview")
    # Frontend: only opened.
    call("GET", f"/api/v1/applications/{application_of('frontend', CANDIDATE['email'])}", token=company)

    rejected = application_of("backend", REJECTED["email"])
    ok(call("POST", f"/api/v1/applications/{rejected}/reject",
            {"reason": "Bu pozisyon için daha uzun bir backend deneyimi arıyoruz."}, company), "reject")

    hired = application_of("data", HIRED["email"])
    call("GET", f"/api/v1/applications/{hired}", token=company)
    for name in ["Screening", "Interview", "Offer"]:
        ok(call("POST", f"/api/v1/applications/{hired}/move-stage", {"targetStageId": stage("data", name)}, company),
           f"move to {name}")
    ok(call("POST", f"/api/v1/applications/{hired}/hire", token=company), "hire")


def withdraw(token, job_title):
    mine = ok(call("GET", "/api/v1/candidate/applications?pageSize=50", token=token), "candidate applications")["items"]
    application = next(a for a in mine if a["jobTitle"] == job_title)
    ok(call("POST", f"/api/v1/candidate/applications/{application['id']}/withdraw", token=token), "withdraw")


def main():
    if already_seeded():
        print("The demo company already exists; nothing to do. Start from an empty database to seed again.")
        return 0

    # Saved before anything is created, so a run that stops halfway still leaves the sign-ins behind.
    for person in [COMPANY, CANDIDATE, *OTHERS]:
        person["password"] = new_password()
    print(f"sign-ins saved to {save_sign_ins()}")

    company = company_session()
    print("company signed up")
    profile = ok(call("GET", "/api/v1/tenant/profile", token=company), "tenant profile")
    ok(call("PUT", "/api/v1/tenant/profile", {
        "description": "Pergel Yazılım, inşaat ve mimarlık ofisleri için proje ve şantiye takip yazılımı geliştirir. "
                       "İstanbul, İzmir ve Ankara'da 45 kişilik bir ekibiz.",
        "website": "https://pergel.example.test", "location": "Istanbul, Turkey", "version": profile["version"]},
        company), "update tenant profile")
    jobs = create_jobs(company)
    print(f"{len(jobs)} jobs created")

    candidate = candidate_session(CANDIDATE)
    ok(call("PUT", "/api/v1/candidate/profile", {"firstName": CANDIDATE["firstName"], "lastName": CANDIDATE["lastName"],
                                                  **CANDIDATE["profile"]}, candidate), "candidate profile")
    ok(call("POST", "/api/v1/candidate/profile/cv", token=candidate, form={"file": cv_file(CANDIDATE)}), "profile CV")
    for job_key, cover_letter in CANDIDATE["applications"]:
        apply(candidate, jobs, job_key, cover_letter, phone=CANDIDATE["profile"]["phoneNumber"])

    tokens = {}
    for person in OTHERS:
        tokens[person["email"]] = candidate_session(person)
        for job_key, cover_letter in person["applications"]:
            apply(tokens[person["email"]], jobs, job_key, cover_letter, cv=cv_file(person))
    print("candidates applied")

    move_through_pipeline(company, jobs, user_id(company))
    withdraw(tokens[WITHDRAWN["email"]], next(j["title"] for j in JOBS if j["key"] == "data"))
    print("done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
