"""Fills a stack with fictional companies, their jobs and candidates, through the real API.

Every person, company and CV here is made up. The passwords are not: each run makes random ones and saves
them to secrets/demo-accounts-<api host>.txt, which git ignores. Confirmation links are read from Mailpit,
so mail must still be going there. The data comes in sets; a set is skipped when its first company already
exists, so a later run adds only the sets that are missing.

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
    "profile": {"description": "Pergel Yazılım, inşaat ve mimarlık ofisleri için proje ve şantiye takip yazılımı "
                               "geliştirir. İstanbul, İzmir ve Ankara'da 45 kişilik bir ekibiz.",
                "website": "https://pergel.example.test", "location": "Istanbul, Turkey"},
}

JOBS = [
    {"key": "backend", "publish": True, "title": "Backend Geliştirici (.NET)", "department": "Mühendislik",
     "city": "Istanbul", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Senior",
     "workArrangement": "Hybrid", "salaryMin": 110000, "salaryMax": 145000, "salaryCurrency": "TRY",
     "benefits": ["PrivateHealthInsurance", "MealCard", "FlexibleHours", "LearningBudget", "BirthdayLeave"],
     "description": "Proje ve şantiye takip uygulamamızın API'lerini geliştirecek bir backend geliştirici arıyoruz.\n\n"
                    "Gereksinimler:\n- C# ve ASP.NET Core ile en az 5 yıl deneyim\n- PostgreSQL ve EF Core\n"
                    "- Arka plan işleri ve mesaj kuyrukları\n\nHaftada üç gün İstanbul ofisindeyiz."},
    {"key": "frontend", "publish": True, "title": "Frontend Geliştirici (React)", "department": "Mühendislik",
     "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
     "workArrangement": "Remote", "salaryMin": 75000, "salaryMax": 100000, "salaryCurrency": "TRY",
     "benefits": ["PrivateHealthInsurance", "HomeOfficeAllowance", "FlexibleHours", "LearningBudget", "GymMembership"],
     "description": "Proje planlama ekranlarımızı React ve TypeScript ile geliştirecek bir ekip arkadaşı arıyoruz.\n\n"
                    "Gereksinimler:\n- React ve TypeScript ile en az 3 yıl deneyim\n- Tablo ve grafik ağırlıklı arayüz tecrübesi\n\n"
                    "Tamamen uzaktan çalışıyoruz."},
    {"key": "data", "publish": True, "title": "Veri Analisti", "department": "Veri",
     "city": "Ankara", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
     "workArrangement": "OnSite", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
     "benefits": ["MealCard", "TransportationSupport", "PrivatePension", "Bonus"],
     "description": "Müşterilerimizin proje maliyet raporlarını hazırlayacak bir veri analisti arıyoruz.\n\n"
                    "Gereksinimler:\n- SQL ve Python\n- Raporlama ve görselleştirme araçları\n- PostgreSQL"},
    {"key": "intern", "publish": False, "title": "Yazılım Stajyeri", "department": "Mühendislik",
     "city": "Istanbul", "country": "Turkey", "employmentType": "Internship", "experienceLevel": "Junior",
     "workArrangement": "Hybrid", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
     "benefits": ["MealCard", "TransportationSupport"],
     "description": "Yaz dönemi için yazılım stajyeri arıyoruz. Taslak, henüz yayında değil."},
]
COMPANY["jobs"] = JOBS

# The candidate to sign in as: a profile, a CV on the account, two applications and an interview. The CV
# text is Latin-1 only, as the generated PDF's font can't show the other Turkish letters.
CANDIDATE = {
    "label": "Candidate with a profile, a CV and an interview",
    "email": "baran.ergin@example.test", "firstName": "Baran", "lastName": "Ergin",
    "profile": {"phoneNumber": "+905550004411", "country": "Turkey", "city": "Eskisehir", "birthDate": "1995-09-03",
                "militaryStatus": "Completed", "drivingLicenses": ["B"]},
    "resume": {
        "experiences": [
            {"company": "Kumsal Lojistik", "position": "Kıdemli Yazılım Mühendisi", "startedOn": "2021-03-01", "endedOn": None},
            {"company": "Dörtyol Bilişim", "position": "Yazılım Mühendisi", "startedOn": "2018-07-01", "endedOn": "2021-02-01"}],
        "educations": [
            {"level": "Bachelor", "school": "Yeşilvadi Teknik Üniversitesi", "department": "Bilgisayar Mühendisliği",
             "startedOn": "2014-09-01", "endedOn": "2018-06-01"}],
        "certificates": [{"name": "Azure Developer Associate", "issuer": "Microsoft", "issuedOn": "2023-03-01"}]},
    "coverLetter": "Merhaba, yedi yıldır .NET ve PostgreSQL ile lojistik ve takip sistemleri geliştiriyorum. "
                   "Ölçeklenen servisler yazmayı ve ekip içinde bilgi paylaşmayı seviyorum.",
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
    "applications": [("backend", "Merhaba, iki yıldır arayüz yazıyorum ve backend tarafına geçmek istiyorum.")],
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
    "applications": [("frontend", "Arayüz tasarımı tarafında katkı verebilirim, Figma ile de çalışıyorum."),
                     ("data", "Raporların görselleştirilmesiyle ilgileniyorum, Power BI biliyorum.")],
}

OTHERS = [REJECTED, HIRED, WITHDRAWN]

# The second set: two more companies and candidates who apply across both. One job has no benefits, so the
# job page can be checked without that section.
LODOS = {
    "label": "Company admin (Lodos Lojistik)", "companyName": "Lodos Lojistik", "slug": "lodos-lojistik",
    "email": "tolga.er@lodos.example.test", "firstName": "Tolga", "lastName": "Er", "preferredLanguage": "tr",
    "profile": {"description": "Lodos Lojistik, Ege'deki üreticiler için depolama ve dağıtım yapar. İzmir'de iki depo "
                               "ve 120 kişilik bir ekiple çalışıyoruz.",
                "website": "https://lodos.example.test", "location": "Izmir, Turkey"},
    "jobs": [
        {"key": "operations", "publish": True, "title": "Operasyon Uzmanı", "department": "Operasyon",
         "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
         "workArrangement": "OnSite", "salaryMin": 55000, "salaryMax": 70000, "salaryCurrency": "TRY",
         "benefits": ["PrivateHealthInsurance", "Cafeteria", "TransportationSupport", "Bonus"],
         "description": "Sevkiyat planlamasını ve depo ile müşteri arasındaki iletişimi yürütecek bir operasyon "
                        "uzmanı arıyoruz.\n\nGereksinimler:\n- Lojistik ya da tedarik zincirinde en az 2 yıl\n"
                        "- Excel ve bir depo yönetim sistemi\n- Vardiyalı çalışmaya uygunluk"},
        {"key": "mobile", "publish": True, "title": "Mobil Geliştirici (Flutter)", "department": "Mühendislik",
         "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
         "workArrangement": "Remote", "salaryMin": 80000, "salaryMax": 110000, "salaryCurrency": "TRY",
         "benefits": ["PrivateHealthInsurance", "FlexibleHours", "HomeOfficeAllowance", "LearningBudget",
                      "BirthdayLeave"],
         "description": "Sürücülerimizin kullandığı teslimat uygulamasını Flutter ile geliştirecek bir ekip "
                        "arkadaşı arıyoruz.\n\nGereksinimler:\n- Flutter ve Dart ile en az 3 yıl\n"
                        "- Çevrimdışı çalışan uygulama deneyimi\n- REST API entegrasyonu"},
        {"key": "warehouse", "publish": True, "title": "Depo Vardiya Sorumlusu", "department": "Operasyon",
         "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Senior",
         "workArrangement": "OnSite", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
         "benefits": ["LifeInsurance", "PrivatePension", "Cafeteria", "TransportationSupport", "ExtraAnnualLeave"],
         "description": "Gece vardiyasında 25 kişilik depo ekibini yönetecek bir vardiya sorumlusu arıyoruz.\n\n"
                        "Gereksinimler:\n- Depo ya da üretimde ekip yönetimi\n- Forklift belgesi tercih sebebi"},
        {"key": "accounting", "publish": True, "title": "Muhasebe Uzmanı", "department": "Finans",
         "city": "Izmir", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
         "workArrangement": "Hybrid", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
         "benefits": [],
         "description": "Fatura, cari hesap ve ay sonu kapanışlarını yürütecek bir muhasebe uzmanı arıyoruz.\n\n"
                        "Gereksinimler:\n- Muhasebe ya da finans bölümü mezunu\n- e-Fatura ve e-Defter deneyimi"},
    ],
}

DEFNE = {
    "label": "Company admin (Defne Sağlık Teknolojileri)", "companyName": "Defne Sağlık Teknolojileri",
    "slug": "defne-saglik", "email": "melis.avci@defne.example.test", "firstName": "Melis", "lastName": "Avcı",
    "preferredLanguage": "tr",
    "profile": {"description": "Defne, aile hekimleri ve küçük klinikler için randevu ve hasta takip yazılımı "
                               "geliştirir. Ankara merkezli, 60 kişilik bir ekibiz.",
                "website": "https://defne.example.test", "location": "Ankara, Turkey"},
    "jobs": [
        {"key": "product", "publish": True, "title": "Ürün Yöneticisi", "department": "Ürün",
         "city": "Ankara", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Senior",
         "workArrangement": "Hybrid", "salaryMin": 120000, "salaryMax": 150000, "salaryCurrency": "TRY",
         "benefits": ["PrivateHealthInsurance", "MentalHealthSupport", "ExtraParentalLeave", "ChildcareSupport",
                      "FlexibleHours", "StockOptions"],
         "description": "Klinik randevu ürünümüzün yol haritasını sahiplenecek bir ürün yöneticisi arıyoruz.\n\n"
                        "Gereksinimler:\n- B2B SaaS ürünlerinde en az 5 yıl\n- Kullanıcı araştırması ve veriyle "
                        "karar verme\n- Sağlık sektörü deneyimi artı"},
        {"key": "qa", "publish": True, "title": "QA Mühendisi", "department": "Mühendislik",
         "city": "Ankara", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Mid",
         "workArrangement": "Hybrid", "salaryMin": None, "salaryMax": None, "salaryCurrency": None,
         "benefits": ["MealCard", "TransportationSupport", "LearningBudget", "GymMembership", "BirthdayLeave",
                      "ExtraAnnualLeave"],
         "description": "Web ve mobil uygulamalarımızın test süreçlerini kuracak bir QA mühendisi arıyoruz.\n\n"
                        "Gereksinimler:\n- Playwright ya da Cypress ile otomasyon\n- API testleri\n"
                        "- Test planı yazma deneyimi"},
        {"key": "devops", "publish": True, "title": "DevOps Mühendisi", "department": "Mühendislik",
         "city": "Istanbul", "country": "Turkey", "employmentType": "FullTime", "experienceLevel": "Senior",
         "workArrangement": "Remote", "salaryMin": 130000, "salaryMax": 170000, "salaryCurrency": "TRY",
         "benefits": ["PrivateHealthInsurance", "LifeInsurance", "PrivatePension", "MentalHealthSupport", "MealCard",
                      "HomeOfficeAllowance", "FlexibleHours", "LearningBudget", "GymMembership", "Bonus",
                      "StockOptions"],
         "description": "Kubernetes üzerindeki altyapımızı ve dağıtım hattımızı yönetecek bir DevOps mühendisi "
                        "arıyoruz.\n\nGereksinimler:\n- Kubernetes ve Terraform\n- PostgreSQL yedekleme ve "
                        "izleme\n- Nöbet düzenine katılım"},
    ],
}

SECOND_SET_COMPANIES = [LODOS, DEFNE]

# Applications are (company, job key, cover letter). Some have a profile, so the apply form starts from
# their phone number.
SECOND_SET_CANDIDATES = [
    {"label": "Candidate (Ozan Kılıç)", "email": "ozan.kilic@example.test", "firstName": "Ozan", "lastName": "Kılıç",
     "profile": {"phoneNumber": "+905550017733", "country": "Turkey", "city": "Izmir", "birthDate": "1996-04-12",
                 "militaryStatus": "Postponed", "drivingLicenses": ["A2", "B"]},
     "resume": {
         "experiences": [
             {"company": "Martı Yazılım", "position": "Mobil Geliştirici", "startedOn": "2020-02-01", "endedOn": None}],
         "educations": [
             {"level": "Bachelor", "school": "Ege Kıyısı Üniversitesi", "department": "Bilgisayar Mühendisliği",
              "startedOn": "2015-09-01", "endedOn": "2019-06-01"}]},
     "coverLetter": "Beş yıldır Flutter ile sahada çalışan ekipler için çevrimdışı çalışan mobil uygulamalar "
                    "geliştiriyorum.",
     "cv": ["Ozan Kilic", "Mobile Developer - Izmir, Turkey", "", "EXPERIENCE",
            "Mobile Developer, Marti Yazilim (2020 - present)", "- Flutter apps for field teams, offline first",
            "- Moved two native apps to one Flutter code base", "",
            "EDUCATION", "BSc Computer Engineering, Ege Kiyisi University, 2019", "",
            "SKILLS", "Flutter, Dart, Kotlin, REST, SQLite, Firebase"],
     "applications": [(LODOS, "mobile", "Sahada çalışan ekipler için çevrimdışı Flutter uygulamaları geliştiriyorum."),
                      (DEFNE, "devops", "Uygulamalarımızın dağıtım hattını da ben kurdum, altyapıya geçmek istiyorum.")]},
    {"label": "Candidate (Elif Yalçın)", "email": "elif.yalcin@example.test", "firstName": "Elif", "lastName": "Yalçın",
     "profile": {"phoneNumber": "+905550028844", "country": "Turkey", "city": "Ankara", "birthDate": "1991-11-02",
                 "drivingLicenses": ["B"]},
     "resume": {
         "experiences": [
             {"company": "Ardıç Sağlık", "position": "Ürün Yöneticisi", "startedOn": "2019-04-01", "endedOn": None},
             {"company": "Kale Danışmanlık", "position": "İş Analisti", "startedOn": "2015-07-01", "endedOn": "2019-03-01"}],
         "educations": [
             {"level": "Bachelor", "school": "Bozkır Teknik Üniversitesi", "department": "Endüstri Mühendisliği",
              "startedOn": "2011-09-01", "endedOn": "2015-06-01"}],
         "certificates": [
             {"name": "Professional Scrum Product Owner", "issuer": "Scrum.org", "issuedOn": "2020-10-01"}]},
     "cv": ["Elif Yalcin", "Product Manager - Ankara", "", "EXPERIENCE",
            "Product Manager, Ardic Saglik (2019 - present)", "- Clinic scheduling product used by 300 practices",
            "Business Analyst, Kale Danismanlik (2015 - 2019)", "",
            "EDUCATION", "BSc Industrial Engineering, Bozkir Technical University, 2015", "",
            "SKILLS", "Product discovery, user research, SQL, roadmapping"],
     "applications": [(DEFNE, "product", "Klinik yazılımlarında altı yıllık ürün deneyimim var."),
                      (DEFNE, "qa", "Ürün tarafından gelip test süreçlerine katkı verebilirim.")]},
    {"label": "Candidate (Burak Şen)", "email": "burak.sen@example.test", "firstName": "Burak", "lastName": "Şen",
     "profile": {"phoneNumber": "+905550039955", "country": "Turkey", "city": "Izmir", "birthDate": "1990-07-21",
                 "militaryStatus": "Completed", "drivingLicenses": ["B", "C", "CE"]},
     "resume": {
         "experiences": [
             {"company": "Doğu Ambar", "position": "Vardiya Amiri", "startedOn": "2016-05-01", "endedOn": None}],
         "educations": [
             {"level": "Associate", "school": "Körfez Meslek Yüksekokulu", "department": "Lojistik",
              "startedOn": "2012-09-01", "endedOn": "2014-06-01"}],
         "certificates": [
             {"name": "Forklift Operatörlüğü", "issuer": "Körfez Halk Eğitim Merkezi", "issuedOn": "2015-03-01"}]},
     "cv": ["Burak Sen", "Logistics Specialist - Izmir", "", "EXPERIENCE",
            "Shift Lead, Dogu Ambar (2016 - present)", "- Led a night shift of 18 people in a cross-dock warehouse", "",
            "EDUCATION", "Associate Degree in Logistics, Korfez Vocational School, 2014", "",
            "SKILLS", "Warehouse management systems, Excel, forklift licence"],
     "applications": [(LODOS, "operations", "Sevkiyat planlamasında sekiz yıllık deneyimim var."),
                      (LODOS, "warehouse", "Gece vardiyasında on kişilik bir depo ekibini yönetiyorum.")]},
    {"label": "Candidate (Zehra Polat)", "email": "zehra.polat@example.test", "firstName": "Zehra", "lastName": "Polat",
     "cv": ["Zehra Polat", "QA Engineer - Izmir", "", "EXPERIENCE",
            "QA Engineer, Yelken Dijital (2021 - present)", "- Playwright suites for a booking site",
            "- API tests in Postman and k6", "",
            "EDUCATION", "BSc Mathematics, Karaburun University, 2020", "",
            "SKILLS", "Playwright, TypeScript, Postman, k6, SQL"],
     "applications": [(DEFNE, "qa", "Son işimde Playwright ile uçtan uca test altyapısı kurdum."),
                      (LODOS, "mobile", "Mobil uygulamalarda test otomasyonu deneyimim var."),
                      (LODOS, "accounting", "Üniversitedeyken bir finans ekibinde yarı zamanlı çalışmıştım.")]},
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
    token = ok(call("POST", "/api/v1/auth/login", {"email": company["email"], "password": company["password"]}),
               f"{company['slug']} sign-in")["accessToken"]
    version = ok(call("GET", "/api/v1/tenant/profile", token=token), "tenant profile")["version"]
    ok(call("PUT", "/api/v1/tenant/profile", {**company["profile"], "version": version}, token), "update tenant profile")
    return token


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


def create_jobs(token, company):
    jobs = {}
    for job in company["jobs"]:
        body = {k: v for k, v in job.items() if k not in ("key", "publish")}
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


# A few steps on the second set, so its lists don't all sit at the first stage.
def move_second_set(tokens):
    def application_of(company, job_key, email):
        items = ok(call("GET", f"/api/v1/applications?pageSize=100&jobId={company['created'][job_key]['id']}",
                        token=tokens[company["slug"]]), "list applications")["items"]
        return next(a["id"] for a in items if a["candidateEmail"] == email)

    def screen(company, job_key, email):
        token = tokens[company["slug"]]
        application = application_of(company, job_key, email)
        call("GET", f"/api/v1/applications/{application}", token=token)
        stages = ok(call("GET", f"/api/v1/jobs/{company['created'][job_key]['id']}/stages", token=token), "stages")
        ok(call("POST", f"/api/v1/applications/{application}/move-stage",
                {"targetStageId": next(s["id"] for s in stages if s["name"] == "Screening")}, token), "screening")

    screen(LODOS, "mobile", "ozan.kilic@example.test")
    screen(DEFNE, "product", "elif.yalcin@example.test")
    screen(DEFNE, "qa", "zehra.polat@example.test")
    rejected = application_of(LODOS, "warehouse", "burak.sen@example.test")
    ok(call("POST", f"/api/v1/applications/{rejected}/reject",
            {"reason": "Bu vardiya için depo yönetim sistemi deneyimi arıyoruz."}, tokens[LODOS["slug"]]), "reject")


def withdraw(token, job_title):
    mine = ok(call("GET", "/api/v1/candidate/applications?pageSize=50", token=token), "candidate applications")["items"]
    application = next(a for a in mine if a["jobTitle"] == job_title)
    ok(call("POST", f"/api/v1/candidate/applications/{application['id']}/withdraw", token=token), "withdraw")


def seed_first_set():
    # Saved before anything is created, so a run that stops halfway still leaves the sign-ins behind.
    print(f"sign-ins saved to {save_sign_ins([COMPANY], [CANDIDATE, *OTHERS], fresh=True)}")

    company = company_session(COMPANY)
    jobs = create_jobs(company, COMPANY)
    print(f"{COMPANY['companyName']}: {len(jobs)} jobs")

    candidate = with_profile(CANDIDATE)
    ok(call("POST", "/api/v1/candidate/profile/cv", token=candidate, form={"file": cv_file(CANDIDATE)}), "profile CV")
    for job_key, cover_letter in CANDIDATE["applications"]:
        apply(candidate, COMPANY, job_key, cover_letter, phone=CANDIDATE["profile"]["phoneNumber"])

    tokens = {}
    for person in OTHERS:
        tokens[person["email"]] = candidate_session(person)
        for job_key, cover_letter in person["applications"]:
            apply(tokens[person["email"]], COMPANY, job_key, cover_letter, cv=cv_file(person))

    move_through_pipeline(company, jobs, user_id(company))
    withdraw(tokens[WITHDRAWN["email"]], next(j["title"] for j in JOBS if j["key"] == "data"))


def seed_second_set():
    print(f"sign-ins saved to {save_sign_ins(SECOND_SET_COMPANIES, SECOND_SET_CANDIDATES, fresh=False)}")

    tokens = {}
    for company in SECOND_SET_COMPANIES:
        tokens[company["slug"]] = company_session(company)
        print(f"{company['companyName']}: {len(create_jobs(tokens[company['slug']], company))} jobs")

    for person in SECOND_SET_CANDIDATES:
        token = with_profile(person)
        for company, job_key, cover_letter in person["applications"]:
            apply(token, company, job_key, cover_letter, cv=cv_file(person),
                  phone=person.get("profile", {}).get("phoneNumber"))

    move_second_set(tokens)


def main():
    if exists(COMPANY):
        print(f"{COMPANY['companyName']} already exists, skipping the first set.")
    else:
        seed_first_set()

    if exists(SECOND_SET_COMPANIES[0]):
        print(f"{SECOND_SET_COMPANIES[0]['companyName']} already exists, skipping the second set.")
    else:
        seed_second_set()

    print("done")
    return 0


if __name__ == "__main__":
    sys.exit(main())
