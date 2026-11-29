"""Fills a fresh local stack with a fictional company, its jobs and candidates, through the real API.

Every person, company and CV here is made up. Confirmation links are read from MailHog, so this works
against the docker compose stack only. Run it once on an empty database; a second run stops early.

    python tools/demo-seed/seed.py
"""
import base64
import json
import os
import quopri
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone

API = os.environ.get("DEMO_API_URL", "http://localhost:5236")
WEB = os.environ.get("DEMO_WEB_URL", "http://localhost:8080")
MAILHOG = os.environ.get("DEMO_MAILHOG_URL", "http://localhost:8025")

# Whole seconds, to compare with MailHog's timestamps.
STARTED_AT = datetime.now(timezone.utc).replace(microsecond=0)

# The sign-in and sign-up endpoints allow a few requests per minute from one address.
RATE_LIMIT_RETRIES = 10
RATE_LIMIT_WAIT_SECONDS = 15

COMPANY = {
    "companyName": "Kuzey Yazılım", "slug": "kuzey-yazilim",
    "email": "selin.kaya@kuzey.example.test", "password": "Kuzey!Demo2026",
    "firstName": "Selin", "lastName": "Kaya", "preferredLanguage": "tr",
}

JOBS = [
    {"key": "backend", "publish": True, "title": "Kıdemli Backend Geliştirici (.NET)", "department": "Mühendislik",
     "city": "Istanbul", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Senior",
     "workArrangement": "Hybrid", "salaryMin": 120000, "salaryMax": 160000, "salaryCurrency": "TRY",
     "description": "Sipariş ve ödeme servislerimizi geliştirecek bir backend geliştirici arıyoruz.\n\n"
                    "Gereksinimler:\n- C# ve ASP.NET Core ile en az 5 yıl deneyim\n- PostgreSQL ve EF Core\n"
                    "- Mesaj kuyrukları (RabbitMQ) bilgisi\n\nHaftada iki gün İstanbul ofisindeyiz."},
    {"key": "frontend", "publish": True, "title": "Frontend Geliştirici (React)", "department": "Mühendislik",
     "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
     "workArrangement": "Remote", "salaryMin": 80000, "salaryMax": 110000, "salaryCurrency": "TRY",
     "description": "Müşteri panelimizi React ve TypeScript ile geliştirecek bir ekip arkadaşı arıyoruz.\n\n"
                    "Gereksinimler:\n- React ve TypeScript ile en az 3 yıl deneyim\n- Erişilebilir arayüz tecrübesi\n\n"
                    "Tamamen uzaktan çalışıyoruz."},
    {"key": "data", "publish": True, "title": "Veri Mühendisi", "department": "Veri",
     "city": "Ankara", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
     "workArrangement": "OnSite", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
     "description": "Raporlama altyapımızı kuracak bir veri mühendisi arıyoruz.\n\n"
                    "Gereksinimler:\n- Python ve SQL\n- Airflow veya benzeri bir orkestrasyon aracı\n- PostgreSQL"},
    {"key": "intern", "publish": False, "title": "Yazılım Stajyeri", "department": "Mühendislik",
     "city": "Istanbul", "country": "Turkey", "employmentType": "Internship", "experienceLevel": "Junior",
     "workArrangement": "Hybrid", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
     "description": "Yaz dönemi için yazılım stajyeri arıyoruz. Taslak, henüz yayında değil."},
]

# Deniz is the candidate to sign in as: a profile, a CV on the account and two applications.
DENIZ = {
    "email": "deniz.aksoy@example.test", "password": "Deniz!Demo2026", "firstName": "Deniz", "lastName": "Aksoy",
    "profile": {"phoneNumber": "+905550102233", "country": "Turkey", "city": "Izmir", "birthDate": "1996-04-12"},
    "cv": ["Deniz Aksoy", "Backend Developer - Izmir, Turkey", "deniz.aksoy@example.test", "",
           "SUMMARY", "Backend developer with 6 years of experience building .NET services and APIs.", "",
           "EXPERIENCE", "Senior Software Engineer, Ege Lojistik (2022 - present)",
           "- Built order tracking services in C#, ASP.NET Core and PostgreSQL.",
           "- Moved message processing to RabbitMQ and cut delivery delays by 40%.",
           "Software Engineer, Liman Teknoloji (2019 - 2022)",
           "- Wrote REST APIs with .NET Core and Entity Framework Core.", "",
           "EDUCATION", "BSc Computer Engineering, Ege University, 2019", "",
           "SKILLS", "C#, .NET, ASP.NET Core, PostgreSQL, Redis, RabbitMQ, Docker, React, TypeScript"],
    "applications": [
        ("backend", "Merhaba, .NET ve PostgreSQL ile 6 yıldır sipariş servisleri geliştiriyorum. "
                    "Kuzey'in ödeme ekibinde çalışmak isterim."),
        ("frontend", "Backend ağırlıklı çalışsam da React ile de ürün geliştirdim."),
    ],
}

OTHERS = [
    {"email": "ece.tan@example.test", "password": "Ece!Demo2026", "firstName": "Ece", "lastName": "Tan",
     "cv": ["Ece Tan", "Frontend Developer - Ankara", "", "EXPERIENCE",
            "Frontend Developer, Bulut Medya (2021 - present)", "- React, TypeScript, Tailwind CSS", "",
            "EDUCATION", "BSc Software Engineering, Ankara University, 2021", "",
            "SKILLS", "React, TypeScript, JavaScript, CSS, Vite, Jest"],
     "applications": [("backend", "Merhaba, backend tarafına geçmek istiyorum.")]},
    {"email": "mert.yildiz@example.test", "password": "Mert!Demo2026", "firstName": "Mert", "lastName": "Yildiz",
     "cv": ["Mert Yildiz", "Data Engineer - Istanbul", "", "EXPERIENCE",
            "Data Engineer, Marmara Analitik (2020 - present)", "- Airflow, Spark and PostgreSQL pipelines",
            "- Built a reporting warehouse used by 300 people", "",
            "EDUCATION", "BSc Statistics, Marmara University, 2020", "",
            "SKILLS", "Python, SQL, Spark, Airflow, PostgreSQL, dbt"],
     "applications": [("data", "Airflow ve Spark ile raporlama altyapısı kurdum, bu ilan tam bana göre.")]},
    {"email": "zeynep.arslan@example.test", "password": "Zeynep!Demo2026", "firstName": "Zeynep", "lastName": "Arslan",
     "cv": ["Zeynep Arslan", "Graphic Designer - Izmir", "", "EXPERIENCE",
            "Graphic Designer, Renk Ajans (2018 - present)", "- Brand identities and print design", "",
            "EDUCATION", "BA Graphic Design, Dokuz Eylul University, 2018", "",
            "SKILLS", "Figma, Illustrator, Photoshop, InDesign"],
     "applications": [("frontend", "Arayüz tasarımı tarafında katkı verebilirim."),
                      ("data", "Veri görselleştirme ile ilgileniyorum.")]},
]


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


# Mails with Turkish text come quoted-printable; the others are plain. Mails from an earlier run to the
# same address are skipped, since their links point at data that is gone.
def latest_link(email, prefix):
    for _ in range(40):
        query = urllib.parse.urlencode({"kind": "to", "query": email})
        _, found = call("GET", f"{MAILHOG}/api/v2/search?{query}")
        for item in found.get("items", []):
            if sent_at(item["Created"]) < STARTED_AT:
                continue
            body = item["Content"]["Body"]
            if "quoted-printable" in item["Content"]["Headers"].get("Content-Transfer-Encoding", []):
                body = quopri.decodestring(body.encode()).decode("utf-8")
            match = re.search(re.escape(prefix) + r'[^"\s<]+', body)
            if match:
                return match.group(0).replace("&amp;", "&")
        time.sleep(0.5)
    raise SystemExit(f"no mail with {prefix} for {email} in MailHog")


# MailHog writes nanoseconds, which datetime can't read, so only the seconds and the offset are kept.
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
    return (f"{person['firstName'].lower()}-{person['lastName'].lower()}-cv.pdf", make_pdf(person["cv"]), "application/pdf")


def company_session():
    ok(call("POST", "/api/v1/auth/register", COMPANY), "company sign-up")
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
    status, payload = call("POST", "/api/v1/auth/login", {"email": COMPANY["email"], "password": COMPANY["password"]})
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

    # Deniz, backend: opened, screened and invited to a technical interview in three days.
    deniz_backend = application_of("backend", DENIZ["email"])
    call("GET", f"/api/v1/applications/{deniz_backend}", token=company)
    ok(call("POST", f"/api/v1/applications/{deniz_backend}/move-stage",
            {"targetStageId": stage("backend", "Screening")}, company), "move Deniz to screening")
    when = (datetime.now(timezone.utc) + timedelta(days=3)).replace(hour=8, minute=0, second=0, microsecond=0)
    ok(call("POST", "/api/v1/interviews", {
        "applicationId": deniz_backend, "type": "Technical", "scheduledAtUtc": when.isoformat().replace("+00:00", "Z"),
        "durationMinutes": 60, "interviewerUserIds": [interviewer_id], "notes": "Mimari ve veritabanı soruları."},
        company), "schedule Deniz's interview")
    # Deniz, frontend: only opened.
    call("GET", f"/api/v1/applications/{application_of('frontend', DENIZ['email'])}", token=company)

    ece = application_of("backend", "ece.tan@example.test")
    ok(call("POST", f"/api/v1/applications/{ece}/reject",
            {"reason": "Bu pozisyon için daha kıdemli bir backend deneyimi arıyoruz."}, company), "reject Ece")

    mert = application_of("data", "mert.yildiz@example.test")
    call("GET", f"/api/v1/applications/{mert}", token=company)
    for name in ["Screening", "Interview", "Offer"]:
        ok(call("POST", f"/api/v1/applications/{mert}/move-stage", {"targetStageId": stage("data", name)}, company),
           f"move Mert to {name}")
    ok(call("POST", f"/api/v1/applications/{mert}/hire", token=company), "hire Mert")


def withdraw(token, job_title):
    mine = ok(call("GET", "/api/v1/candidate/applications?pageSize=50", token=token), "candidate applications")["items"]
    application = next(a for a in mine if a["jobTitle"] == job_title)
    ok(call("POST", f"/api/v1/candidate/applications/{application['id']}/withdraw", token=token), "withdraw")


def main():
    if already_seeded():
        print("The demo company already exists; nothing to do. Start from an empty database to seed again.")
        return 0

    company = company_session()
    print("company signed up")
    profile = ok(call("GET", "/api/v1/tenant/profile", token=company), "tenant profile")
    ok(call("PUT", "/api/v1/tenant/profile", {
        "description": "Kuzey Yazılım, lojistik ve e-ticaret şirketlerine sipariş, ödeme ve raporlama yazılımları "
                       "geliştirir. İstanbul, İzmir ve Ankara'da 60 kişilik bir ekibiz.",
        "website": "https://kuzey.example.test", "location": "Istanbul, Turkey", "version": profile["version"]},
        company), "update tenant profile")
    jobs = create_jobs(company)
    print(f"{len(jobs)} jobs created")

    deniz = candidate_session(DENIZ)
    ok(call("PUT", "/api/v1/candidate/profile", {"firstName": DENIZ["firstName"], "lastName": DENIZ["lastName"],
                                                  **DENIZ["profile"]}, deniz), "Deniz's profile")
    ok(call("POST", "/api/v1/candidate/profile/cv", token=deniz, form={"file": cv_file(DENIZ)}), "Deniz's CV")
    for job_key, cover_letter in DENIZ["applications"]:
        apply(deniz, jobs, job_key, cover_letter, phone=DENIZ["profile"]["phoneNumber"])

    tokens = {}
    for person in OTHERS:
        tokens[person["firstName"]] = candidate_session(person)
        for job_key, cover_letter in person["applications"]:
            apply(tokens[person["firstName"]], jobs, job_key, cover_letter, cv=cv_file(person))
    print("candidates applied")

    move_through_pipeline(company, jobs, user_id(company))
    withdraw(tokens["Zeynep"], next(j["title"] for j in JOBS if j["key"] == "data"))
    print("done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
