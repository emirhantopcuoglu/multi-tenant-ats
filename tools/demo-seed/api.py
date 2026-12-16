"""API, Mailpit and account helpers shared by the demo sets."""
import base64
import json
import os
import re
import secrets
import string
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path

import logos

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


# With retry_rate_limit off, a 429 comes back to the caller instead of being waited out.
def call(method, path, body=None, token=None, form=None, retry_rate_limit=True):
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
            if error.code != 429 or not retry_rate_limit:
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
def save_sign_ins(companies, candidates, fresh):
    for person in [*companies, *candidates]:
        person["password"] = new_password()
    SECRETS_DIR.mkdir(exist_ok=True)
    path = SECRETS_DIR / f"demo-accounts-{urllib.parse.urlparse(API).netloc.replace(':', '-')}.txt"
    append = not fresh and path.exists()
    lines = [] if append else [f"Demo sign-ins for {API}, made {STARTED_AT:%Y-%m-%d}.", ""]
    for person, page in [(c, "/login") for c in companies] + [(p, "/candidate/login") for p in candidates]:
        lines += [person["label"], f"  {WEB}{page}", f"  {person['email']}", f"  {person['password']}", ""]
    flags = os.O_WRONLY | os.O_CREAT | (os.O_APPEND if append else os.O_TRUNC)
    with os.fdopen(os.open(path, flags, 0o600), "w", encoding="utf-8") as file:
        file.write(("\n" if append else "") + "\n".join(lines))
    return path


SIGN_UP_FIELDS = ("companyName", "slug", "email", "password", "firstName", "lastName", "preferredLanguage")


# Signs the company up, confirms it and fills its public profile.
def company_session(company):
    ok(call("POST", "/api/v1/auth/register", {k: company[k] for k in SIGN_UP_FIELDS}), f"{company['slug']} sign-up")
    link = latest_link(company["email"], f"{WEB}/confirm-email")
    ok(call("POST", "/api/v1/auth/confirm-email",
            {"userId": query_param(link, "userId"), "token": query_param(link, "token")}),
       f"{company['slug']} email confirmation")
    token = company_login(company)
    version = ok(call("GET", "/api/v1/tenant/profile", token=token), "tenant profile")["version"]
    profile = ok(call("PUT", "/api/v1/tenant/profile", {**company["profile"], "version": version}, token),
                 "update tenant profile")
    if "logo" in company:
        ok(call("PUT", "/api/v1/tenant/profile/logo", token=token,
                form={"file": (f"{company['slug']}.png", logos.draw(company["logo"]), "image/png"),
                      "version": profile["version"]}),
           f"{company['slug']} logo")
    return token


def company_login(company):
    return ok(call("POST", "/api/v1/auth/login", {"email": company["email"], "password": company["password"]}),
              f"{company['slug']} sign-in")["accessToken"]


def candidate_login(person):
    return ok(call("POST", "/api/v1/candidate/auth/login", {"email": person["email"], "password": person["password"]}),
              f"{person['firstName']} sign-in")["accessToken"]


def candidate_session(person):
    token = ok(call("POST", "/api/v1/candidate/auth/register", {
        "email": person["email"], "password": person["password"], "firstName": person["firstName"],
        "lastName": person["lastName"], "preferredLanguage": "tr", "acceptedConsent": True}),
        f"{person['firstName']} sign-up")["accessToken"]
    link = latest_link(person["email"], f"{WEB}/candidate/verify-email")
    ok(call("POST", "/api/v1/candidate/auth/verify-email", {"token": query_param(link, "token")}, token),
       f"{person['firstName']} email verification")
    return token


def exists(company):
    status, _ = call("GET", f"/public/companies/{company['slug']}")
    return status == 200


# The fields the API takes; the seed keeps its own notes on the same dicts.
JOB_FIELDS = ("title", "department", "city", "country", "employmentType", "experienceLevel", "workArrangement",
              "salaryMin", "salaryMax", "salaryCurrency", "benefits", "description")


def create_jobs(token, company):
    jobs = {}
    for job in company["jobs"]:
        body = {k: job[k] for k in JOB_FIELDS}
        created = ok(call("POST", "/api/v1/jobs", body, token), f"create job {job['key']}")
        if job["publish"]:
            ok(call("POST", f"/api/v1/jobs/{created['id']}/publish", token=token), f"publish job {job['key']}")
        detail = ok(call("GET", f"/api/v1/jobs/{created['id']}", token=token), "job detail")
        jobs[job["key"]] = {"id": created["id"], "slug": detail["slug"]}
    company["created"] = jobs
    return jobs


def apply(token, company, job_key, cover_letter, cv=None, phone=None):
    form = {"Phone": phone, "CoverLetter": cover_letter}
    if cv is not None:
        form["Cv"] = cv
    path = f"/{company['slug']}/jobs/{urllib.parse.quote(company['created'][job_key]['slug'])}/apply"
    return ok(call("POST", path, token=token, form=form), f"apply to {job_key}")


def with_profile(person):
    token = candidate_session(person)
    if "profile" in person:
        ok(call("PUT", "/api/v1/candidate/profile",
                {"firstName": person["firstName"], "lastName": person["lastName"], **person["profile"]}, token),
           f"{person['firstName']} profile")
    if "coverLetter" in person:
        ok(call("PUT", "/api/v1/candidate/profile/cover-letter", {"coverLetter": person["coverLetter"]}, token),
           f"{person['firstName']} cover letter")
    for section, entries in person.get("resume", {}).items():
        for entry in entries:
            ok(call("POST", f"/api/v1/candidate/profile/{section}", entry, token), f"{person['firstName']} {section}")
    return token


def upload_profile_cv(token, person):
    ok(call("POST", "/api/v1/candidate/profile/cv", token=token, form={"file": cv_file(person)}),
       f"{person['firstName']} profile CV")


def withdraw(token, job_title):
    mine = ok(call("GET", "/api/v1/candidate/applications?pageSize=50", token=token), "candidate applications")["items"]
    application = next(a for a in mine if a["jobTitle"] == job_title)
    ok(call("POST", f"/api/v1/candidate/applications/{application['id']}/withdraw", token=token), "withdraw")
