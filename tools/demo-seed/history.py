"""The history set: four companies whose hiring goes back months, with about seventy candidates.

The applications are spread over five months, and each company answers its applicants at its own pace, so
the lists, timelines and response figures look like a platform that has been running for a while. Everything
is made through the API in date order, then backdate.py moves the dates back. The names, dates and outcomes
come from a fixed random seed, so every run makes the same data.
"""
import math
import random
import time
import uuid
from datetime import datetime, timedelta, timezone

import backdate
from api import (STARTED_AT, apply, call, candidate_login, company_login, company_session, create_jobs, ok,
                 save_sign_ins, upload_profile_cv, user_id, with_profile)

RANDOM_SEED = 2026

# One more than the default per-IP limit. The set makes a few hundred limited requests, so it only runs
# once the limit is raised.
PROBE_REQUESTS = 6

# Steps are planned up to this long before the run starts, so none ends up in the future.
LATEST_STEP = STARTED_AT - timedelta(minutes=30)
# The response badge only counts applications at least this old, so the response rates are set on those.
COUNTED_AFTER_DAYS = 14
# A withdrawal comes up to six days after the company opens the application, which can take eight, so only
# applications this old are picked for it.
WITHDRAWABLE_AFTER_DAYS = 16
PUBLICATION_DAYS = 30  # Job.PublicationDays
APPLICATIONS_PER_CANDIDATE = 2.2

PROFILE_RATE = 0.8
RESUME_RATE = 0.65
PROFILE_COVER_LETTER_RATE = 0.35
COVER_LETTER_RATE = 0.65
DRIVING_LICENCE_RATE = 0.65
PROFILE_LOOK_RATE = 0.4
CV_DOWNLOAD_RATE = 0.4
UNANSWERED_VIEW_RATE = 0.5

# Access tokens last 15 minutes; a long run signs in again before they run out.
TOKEN_REFRESH_SECONDS = 600
# Two steps of one application are this far apart in real time, so each record can be told apart.
STEP_SPACING_SECONDS = 1.5
# Time for the consumers to write the last notifications before the dates are moved.
CONSUMER_SETTLE_SECONDS = 5
PROGRESS_EVERY_STEPS = 100

# Companies act in working hours, Turkish time, which has stayed UTC+3 all year since 2016.
TURKISH_TIME = timedelta(hours=3)
OFFICE_OPENS_HOUR = 9
OFFICE_CLOSES_HOUR = 18
SATURDAY = 5
COMPANY_STEPS = {"view", "profile", "cv", "move", "reject", "hire", "schedule"}
# A booked interview is still ahead when the run starts, so it was booked in the last few days.
BOOKED_WITHIN_DAYS = 5

FIRST_NAMES_FEMALE = ["Ayşe", "Zeynep", "Ece", "Gizem", "Irmak", "Leyla", "Nazlı", "Pelin", "Sinem", "Tuğba",
                      "Yasemin", "Ceren", "Derin", "Feride", "Hande", "Melike", "Rabia", "Sena", "Buse", "Damla",
                      "Esra", "Merve", "Özge", "Aslı"]
FIRST_NAMES_MALE = ["Ahmet", "Mehmet", "Mustafa", "Can", "Emre", "Hakan", "Kerem", "Murat", "Onur", "Serkan",
                    "Taner", "Umut", "Yiğit", "Berk", "Efe", "Gökhan", "İlker", "Oğuz", "Volkan", "Barış", "Cem",
                    "Deniz", "Furkan", "Koray"]
LAST_NAMES = ["Akın", "Altun", "Arıkan", "Aslan", "Bayram", "Bulut", "Çelik", "Demir", "Doğan", "Erdem", "Güler",
              "Gündoğdu", "Işık", "Karaca", "Kaya", "Korkmaz", "Kurt", "Metin", "Oral", "Özkan", "Özdemir", "Sarı",
              "Soylu", "Taş", "Tekin", "Toprak", "Turan", "Uysal", "Yavuz", "Yıldız", "Yılmaz", "Yurt", "Zengin",
              "Ateş", "Çetin", "Duru", "Eren", "Gök", "Kılınç", "Sönmez"]
SCHOOLS = [("Çamlıtepe Üniversitesi", "Camlitepe University"), ("Kuzeyyaka Üniversitesi", "Kuzeyyaka University"),
           ("Akkum Üniversitesi", "Akkum University"), ("Yeşilvadi Teknik Üniversitesi", "Yesilvadi Technical University"),
           ("Bozkır Teknik Üniversitesi", "Bozkir Technical University"), ("Ege Kıyısı Üniversitesi", "Ege Kiyisi University")]

# A role is (title on the profile, title on the CV, CV lines, skills).
FAMILIES = {
    "food": {
        "cities": ["Bursa", "İstanbul", "Balıkesir", "Eskişehir"], "field": "gıda üretimi ve kalite",
        "interview": "PhoneScreen",
        "roles": [
            ("Gıda Mühendisi", "Food Engineer",
             ["- Ran HACCP checks on two dry food lines", "- Ran shelf life tests for new products"],
             "HACCP, ISO 22000, lab analysis, Excel"),
            ("Kalite Kontrol Uzmanı", "Quality Control Specialist",
             ["- Checked raw materials and final products for 30 lines", "- Prepared the plant for two customer audits"],
             "Quality control, HACCP, ISO 9001, SAP QM"),
            ("Üretim Planlama Uzmanı", "Production Planner",
             ["- Planned weekly production for three shifts", "- Cut changeover time on the packing line by 15%"],
             "Production planning, SAP PP, Excel, OEE")],
        "employers": ["Ova Süt Ürünleri", "Bereket Un", "Yayla Konserve", "Toros Makarna", "Gökçe Gıda"],
        "departments": [("Gıda Mühendisliği", "Food Engineering"), ("Endüstri Mühendisliği", "Industrial Engineering"),
                        ("Kimya Mühendisliği", "Chemical Engineering")],
    },
    "electrical": {
        "cities": ["Ankara", "Konya", "Kayseri", "Eskişehir"], "field": "enerji ve elektrik projeleri",
        "interview": "Technical",
        "roles": [
            ("Elektrik Mühendisi", "Electrical Engineer",
             ["- Drew MV and LV single-line diagrams for solar plants", "- Prepared grid connection files"],
             "AutoCAD Electrical, MV/LV design, ETAP"),
            ("Saha Mühendisi", "Field Engineer",
             ["- Led installation and commissioning at four solar plants", "- Managed site crews of up to 30 people"],
             "Commissioning, PVsyst, MV switchgear, site safety")],
        "employers": ["Kızılırmak Elektrik", "Güneşli Enerji", "Bozkır Taahhüt", "Volta Mühendislik"],
        "departments": [("Elektrik-Elektronik Mühendisliği", "Electrical and Electronics Engineering"),
                        ("Enerji Sistemleri Mühendisliği", "Energy Systems Engineering")],
    },
    "software": {
        "cities": ["İstanbul", "Ankara", "İzmir", "Kocaeli"], "field": "yazılım geliştirme",
        "interview": "Technical",
        "roles": [
            ("Backend Geliştirici", "Backend Developer",
             ["- Built payment and order APIs in Go and PostgreSQL", "- Moved a batch job to a queue and halved its run time"],
             "Go, PostgreSQL, Kafka, Docker, gRPC"),
            ("iOS Geliştirici", "iOS Developer",
             ["- Shipped a banking app with 200k monthly users", "- Moved the app from UIKit to SwiftUI screen by screen"],
             "Swift, SwiftUI, Combine, REST, XCTest"),
            ("Yazılım Geliştirici", "Software Developer",
             ["- Wrote data collectors for factory machines over Modbus", "- Built dashboards on a time series database"],
             "C#, Python, OPC UA, Modbus, InfluxDB")],
        "employers": ["Pusula Bilişim", "Kanat Teknoloji", "Mercan Yazılım", "Ufuk Dijital"],
        "departments": [("Bilgisayar Mühendisliği", "Computer Engineering"), ("Yazılım Mühendisliği", "Software Engineering")],
    },
    "finance": {
        "cities": ["İstanbul", "Ankara", "Antalya", "İzmir"], "field": "finans ve analiz",
        "interview": "Technical",
        "roles": [
            ("Finansal Analist", "Financial Analyst",
             ["- Built cash flow models for five investment projects", "- Prepared monthly reports for the board"],
             "Financial modelling, Excel, Power BI, IFRS"),
            ("Risk Analisti", "Risk Analyst",
             ["- Reviewed merchant applications and set transaction limits", "- Wrote SQL rules that flag suspicious payments"],
             "Credit risk, fraud prevention, SQL, Excel"),
            ("Gelir Analisti", "Revenue Analyst",
             ["- Set daily room prices for two resort hotels", "- Built a demand forecast for the summer season"],
             "Revenue management, forecasting, Opera PMS, Excel")],
        "employers": ["Sedir Finans", "Kule Danışmanlık", "Asma Yatırım", "Mavi Defter Danışmanlık"],
        "departments": [("İşletme", "Business Administration"), ("Ekonomi", "Economics"), ("Matematik", "Mathematics")],
    },
    "service": {
        "cities": ["Antalya", "İstanbul", "Bursa", "Muğla", "İzmir"], "field": "müşteri ve misafir ilişkileri",
        "interview": "PhoneScreen",
        "roles": [
            ("Satış Temsilcisi", "Sales Representative",
             ["- Managed 60 retail accounts in the Marmara region", "- Grew regional sales by 18% in one year"],
             "Field sales, CRM, negotiation, Excel"),
            ("Ön Büro Şefi", "Front Office Supervisor",
             ["- Ran the front desk of a 400 room resort", "- Trained 15 new receptionists each season"],
             "Opera PMS, guest relations, English, German"),
            ("Animatör", "Entertainment Host",
             ["- Hosted evening shows and kids club activities", "- Planned weekly activity programmes"],
             "Stage shows, event planning, English, Russian"),
            ("Müşteri Temsilcisi", "Customer Support Agent",
             ["- Answered 70 tickets a day by phone and email", "- Wrote help articles for common questions"],
             "Zendesk, written communication, English")],
        "employers": ["Sahil Otel", "Kumru Resort", "Çamlık Tatil Köyü", "Köprü Pazarlama", "Akdeniz Çağrı Merkezi"],
        "departments": [("Turizm İşletmeciliği", "Tourism Management"), ("İşletme", "Business Administration"),
                        ("Halkla İlişkiler", "Public Relations")],
    },
}

COVER_LETTERS = [
    "Merhaba, {years} yıldır {field} alanında çalışıyorum. {company} ekibine katılmak isterim.",
    "İlanınızı görünce başvurmak istedim. Aradığınız deneyimin büyük kısmı bende var.",
    "{field} tarafında {years} yıllık deneyimim var. Görüşme fırsatı verirseniz sevinirim.",
    "Şu an {employer} bünyesinde çalışıyorum ve yeni bir ekibe geçmek istiyorum.",
    "Merhaba, özgeçmişimi ekledim. Uygun görürseniz kısa bir görüşme yapmak isterim.",
]
PROFILE_COVER_LETTER = ("{years} yıllık {field} deneyimim var. Düzenli çalışmayı ve ekip içinde açık iletişimi "
                        "önemserim.")
REJECTION_REASONS = [
    "Bu pozisyon için daha uzun bir deneyim arıyoruz. İlginiz için teşekkür ederiz.",
    "Süreci, beklentilerimize daha yakın bir adayla ilerletmeye karar verdik.",
    "Şu an için başka bir profille ilerliyoruz. İleride yeni ilanlarımıza da başvurabilirsiniz.",
]
FILLED_REASON = "Pozisyonu doldurduk. Başvurunuz için teşekkür ederiz."
INTERVIEW_NOTES = {"PhoneScreen": "Kısa bir tanışma ve beklentiler.",
                   "Technical": "Teknik sorular ve kısa bir vaka çalışması."}

# What follows when a company opens an application it answers, by how the job ended: (steps, weight).
ANSWER_PATHS = {
    "filled": [([("reject", None)], 45), ([("move", "Screening"), ("reject", None)], 35),
               ([("move", "Screening"), ("move", "Interview"), ("reject", None)], 20)],
    "expired": [([("reject", None)], 40), ([("move", "Screening"), ("reject", None)], 30),
                ([("move", "Screening")], 30)],
    None: [([("reject", None)], 30), ([("move", "Screening")], 30), ([("move", "Screening"), ("schedule", None)], 25),
           ([("move", "Screening"), ("reject", None)], 15)],
}
HIRE_PATH = [("move", "Screening"), ("move", "Interview"), ("move", "Offer"), ("hire", None)]


def job(key, title, department, city, level, arrangement, salary, benefits, description, family, days_ago,
        closes, applicants, employment="FullTime"):
    low, high = salary or (None, None)
    return {"key": key, "publish": True, "title": title, "department": department, "city": city,
            "country": "Türkiye", "employmentType": employment, "experienceLevel": level,
            "workArrangement": arrangement, "salaryMin": low, "salaryMax": high,
            "salaryCurrency": "TRY" if salary else None, "benefits": benefits, "description": description,
            "family": family, "publishedDaysAgo": days_ago, "closes": closes, "applicants": applicants}


# The response rates are shares of applications at least 14 days old; the delays are in days.
KERVAN = {
    "label": "Company admin (Kervan Gıda)", "companyName": "Kervan Gıda", "slug": "kervan-gida", "shortName": "Kervan",
    "email": "selin.aksoy@kervan.example.test", "firstName": "Selin", "lastName": "Aksoy", "preferredLanguage": "tr",
    "logo": "kervan",
    "profile": {"description": "Kervan Gıda, Bursa'daki iki tesisinde makarna, bulgur ve kuru gıda üretir. "
                               "Ürünlerimiz 14 ülkeye gidiyor; 320 kişilik bir ekibiz.",
                "website": "https://kervan.example.test", "location": "Bursa, Türkiye", "sector": "FoodAndBeverage",
                "employeeCount": "From201To500", "foundedYear": 1998,
                "linkedInUrl": "https://www.linkedin.com/company/kervan-gida-demo",
                "instagramUrl": "https://www.instagram.com/kervangida.demo",
                "benefits": ["PrivateHealthInsurance", "Cafeteria", "TransportationSupport", "Bonus", "ExtraAnnualLeave"]},
    "responseRate": 0.9, "recentResponseRate": 0.7, "openDelayDays": (0.2, 2.5), "stepGapDays": (1, 4), "withdrawals": 2,
    "jobs": [
        job("quality", "Kalite Kontrol Uzmanı", "Kalite", "Bursa", "Mid", "OnSite", (52000, 65000),
            ["PrivateHealthInsurance", "Cafeteria", "TransportationSupport", "Bonus"],
            "Makarna ve bulgur hatlarımızda hammadde ve son ürün kontrollerini yürütecek bir kalite kontrol uzmanı "
            "arıyoruz.\n\nGereksinimler:\n- Gıda, kimya ya da biyoloji mühendisliği mezunu\n- HACCP ve ISO 22000 "
            "bilgisi\n- Laboratuvar analizlerinde en az 2 yıl deneyim", "food", 165, "filled", 12),
        job("sales", "Satış Temsilcisi (Marmara)", "Satış", "Bursa", "Mid", "Hybrid", None,
            ["PrivateHealthInsurance", "MealCard", "Bonus"],
            "Marmara bölgesindeki market zincirleri ve toptancılarla ilişkileri yürütecek bir satış temsilcisi "
            "arıyoruz.\n\nGereksinimler:\n- Hızlı tüketim satışında en az 3 yıl\n- B sınıfı ehliyet ve seyahate "
            "uygunluk\n- CRM kullanımı", "service", 115, "expired", 10),
        job("planning", "Üretim Planlama Uzmanı", "Üretim", "Bursa", "Senior", "OnSite", (70000, 90000),
            ["PrivateHealthInsurance", "Cafeteria", "TransportationSupport", "PrivatePension", "Bonus"],
            "Üç vardiyalı üretimimizin haftalık planlarını hazırlayacak ve hat verimliliğini takip edecek bir uzman "
            "arıyoruz.\n\nGereksinimler:\n- Endüstri ya da gıda mühendisliği mezunu\n- SAP PP ya da benzeri bir "
            "ERP\n- Üretim planlamada en az 5 yıl", "food", 26, None, 9),
        job("food-engineer", "Gıda Mühendisi", "Ar-Ge", "Bursa", "Junior", "OnSite", None,
            ["PrivateHealthInsurance", "Cafeteria", "TransportationSupport", "LearningBudget"],
            "Yeni ürün denemelerinde Ar-Ge ekibimize destek olacak bir gıda mühendisi arıyoruz. Yeni mezunların "
            "başvurularını da bekliyoruz.\n\nGereksinimler:\n- Gıda mühendisliği mezunu\n- Laboratuvar ve pilot "
            "üretim ilgisi\n- İyi derecede İngilizce", "food", 19, None, 9),
    ],
}

ATLAS = {
    "label": "Company admin (Atlas Enerji)", "companyName": "Atlas Enerji", "slug": "atlas-enerji", "shortName": "Atlas",
    "email": "mert.kalkan@atlas.example.test", "firstName": "Mert", "lastName": "Kalkan", "preferredLanguage": "tr",
    "logo": "atlas",
    "profile": {"description": "Atlas Enerji, İç Anadolu'da güneş ve rüzgâr santralleri kurar ve işletir. 2011'den "
                               "bu yana 40'tan fazla santrali devreye aldık; Ankara merkezli, 140 kişiyiz.",
                "website": "https://atlas.example.test", "location": "Ankara, Türkiye", "sector": "Energy",
                "employeeCount": "From51To200", "foundedYear": 2011,
                "linkedInUrl": "https://www.linkedin.com/company/atlas-enerji-demo",
                "benefits": ["PrivateHealthInsurance", "LifeInsurance", "PrivatePension", "MealCard", "FlexibleHours",
                             "LearningBudget"]},
    "responseRate": 0.76, "recentResponseRate": 0.5, "openDelayDays": (0.5, 4), "stepGapDays": (2, 6), "withdrawals": 2,
    "jobs": [
        job("field", "Saha Mühendisi (GES)", "Proje", "Konya", "Mid", "OnSite", (75000, 95000),
            ["PrivateHealthInsurance", "LifeInsurance", "MealCard", "TransportationSupport"],
            "Konya'daki güneş santrali projelerimizde kurulum ve devreye almayı yönetecek bir saha mühendisi "
            "arıyoruz.\n\nGereksinimler:\n- Elektrik ya da enerji sistemleri mühendisliği mezunu\n- OG/AG saha "
            "deneyimi\n- Şantiyede çalışmaya uygunluk", "electrical", 150, "filled", 12),
        job("project-finance", "Proje Finansmanı Uzmanı", "Finans", "Ankara", "Senior", "Hybrid", None,
            ["PrivateHealthInsurance", "LifeInsurance", "PrivatePension", "FlexibleHours"],
            "Yeni santral yatırımlarımızın finansman modellerini kuracak ve bankalarla süreci yürütecek bir uzman "
            "arıyoruz.\n\nGereksinimler:\n- Proje finansmanı ya da kurumsal bankacılıkta en az 5 yıl\n- İleri düzey "
            "Excel ve finansal modelleme\n- İyi derecede İngilizce", "finance", 95, "expired", 10),
        job("electrical", "Elektrik Mühendisi", "Mühendislik", "Ankara", "Mid", "OnSite", (70000, 88000),
            ["PrivateHealthInsurance", "LifeInsurance", "MealCard", "LearningBudget"],
            "Rüzgâr ve güneş santrallerimizin elektrik projelerini hazırlayacak bir mühendis arıyoruz.\n\n"
            "Gereksinimler:\n- AutoCAD ile proje çizimi\n- Şebeke bağlantı süreçleri bilgisi\n- En az 3 yıl deneyim",
            "electrical", 24, None, 7),
        job("scada", "SCADA Yazılım Geliştirici", "Yazılım", "Ankara", "Mid", "Hybrid", (80000, 105000),
            ["PrivateHealthInsurance", "MealCard", "FlexibleHours", "LearningBudget", "HomeOfficeAllowance"],
            "Santrallerimizden gelen verileri toplayan izleme yazılımımızı geliştirecek bir ekip arkadaşı arıyoruz."
            "\n\nGereksinimler:\n- C# ya da Python ile en az 3 yıl\n- Modbus, OPC UA gibi endüstriyel protokoller\n"
            "- Zaman serisi veritabanları", "software", 16, None, 6),
    ],
}

MAVI_LIMAN = {
    "label": "Company admin (Mavi Liman Turizm)", "companyName": "Mavi Liman Turizm", "slug": "mavi-liman",
    "shortName": "Mavi Liman", "email": "gamze.ucar@mavi-liman.example.test", "firstName": "Gamze", "lastName": "Uçar",
    "preferredLanguage": "tr", "logo": "mavi-liman",
    "profile": {"description": "Mavi Liman, Antalya ve Muğla'da üç sahil oteli işletir. Sezonda 450 kişiyle "
                               "çalışıyoruz; kışın da açık kalan ekiplerimiz var.",
                "website": "https://mavi-liman.example.test", "location": "Antalya, Türkiye",
                "sector": "TourismAndHospitality", "employeeCount": "From201To500", "foundedYear": 2005,
                "linkedInUrl": "https://www.linkedin.com/company/mavi-liman-demo",
                "instagramUrl": "https://www.instagram.com/maviliman.demo",
                "benefits": ["Cafeteria", "TransportationSupport", "PrivateHealthInsurance", "Bonus"]},
    "responseRate": 0.6, "recentResponseRate": 0.3, "openDelayDays": (1.5, 8), "stepGapDays": (2, 7), "withdrawals": 2,
    "jobs": [
        job("front-office", "Ön Büro Müdürü", "Ön Büro", "Antalya", "Senior", "OnSite", None,
            ["Cafeteria", "TransportationSupport", "PrivateHealthInsurance", "Bonus"],
            "Belek'teki otelimizin ön büro ekibini yönetecek bir müdür arıyoruz.\n\nGereksinimler:\n- Beş yıldızlı "
            "otellerde en az 5 yıl ön büro deneyimi\n- Opera PMS\n- İngilizce ve Almanca", "service", 140, "filled", 11),
        job("animation", "Animasyon Ekip Lideri", "Animasyon", "Antalya", "Mid", "OnSite", None,
            ["Cafeteria", "TransportationSupport"],
            "Sezon boyunca 12 kişilik animasyon ekibimizi yönetecek bir ekip lideri arıyoruz.\n\nGereksinimler:\n"
            "- Animasyonda en az 3 sezon\n- Sahne ve etkinlik planlama\n- En az bir yabancı dil",
            "service", 105, "expired", 10, employment="Contract"),
        job("revenue", "Gelir Yöneticisi", "Satış ve Pazarlama", "Antalya", "Senior", "Hybrid", (90000, 120000),
            ["PrivateHealthInsurance", "Cafeteria", "Bonus", "FlexibleHours"],
            "Üç otelimizin fiyatlandırma ve kanal yönetimini yürütecek bir gelir yöneticisi arıyoruz.\n\n"
            "Gereksinimler:\n- Otelcilikte gelir yönetimi deneyimi\n- Talep tahmini ve raporlama\n- İleri düzey Excel",
            "finance", 25, None, 6),
        job("guest-relations", "Misafir İlişkileri Uzmanı", "Misafir İlişkileri", "Antalya", "Junior", "OnSite", None,
            ["Cafeteria", "TransportationSupport", "PrivateHealthInsurance"],
            "Misafirlerimizin konaklama boyunca ilk temas noktası olacak bir ekip arkadaşı arıyoruz.\n\n"
            "Gereksinimler:\n- Turizm ya da otelcilik eğitimi\n- İyi derecede İngilizce; Rusça ya da Almanca artı\n"
            "- Vardiyalı çalışmaya uygunluk", "service", 17, None, 6),
    ],
}

POYRAZ = {
    "label": "Company admin (Poyraz Ödeme Sistemleri)", "companyName": "Poyraz Ödeme Sistemleri",
    "slug": "poyraz-odeme", "shortName": "Poyraz", "email": "arda.keskin@poyraz.example.test", "firstName": "Arda",
    "lastName": "Keskin", "preferredLanguage": "tr",
    "profile": {"description": "Poyraz, küçük işletmeler için sanal POS ve ödeme bağlantısı altyapısı sunar. "
                               "İstanbul'da 85 kişilik bir ekibiz.",
                "website": "https://poyraz.example.test", "location": "İstanbul, Türkiye",
                "sector": "FinanceAndBanking", "employeeCount": "From51To200", "foundedYear": 2016,
                "linkedInUrl": "https://www.linkedin.com/company/poyraz-odeme-demo",
                "xUrl": "https://x.com/poyrazodeme_demo", "gitHubUrl": "https://github.com/poyraz-odeme-demo",
                "benefits": ["PrivateHealthInsurance", "MentalHealthSupport", "MealCard", "HomeOfficeAllowance",
                             "FlexibleHours", "LearningBudget", "StockOptions"]},
    "responseRate": 1.0, "recentResponseRate": 0.6, "openDelayDays": (0.1, 1.5), "stepGapDays": (1, 3), "withdrawals": 1,
    "jobs": [
        job("support", "Müşteri Destek Uzmanı", "Destek", "İstanbul", "Junior", "Hybrid", (38000, 45000),
            ["PrivateHealthInsurance", "MealCard", "FlexibleHours"],
            "Üye işyerlerimizin ödeme ve entegrasyon sorularını yanıtlayacak bir destek uzmanı arıyoruz.\n\n"
            "Gereksinimler:\n- Çağrı merkezi ya da destek ekibinde en az 1 yıl\n- Yazılı iletişimde özen\n"
            "- Zendesk ya da benzeri bir araç", "service", 70, "filled", 12),
        job("backend", "Kıdemli Backend Geliştirici (Go)", "Mühendislik", "İstanbul", "Senior", "Remote",
            (140000, 180000),
            ["PrivateHealthInsurance", "MentalHealthSupport", "HomeOfficeAllowance", "FlexibleHours", "LearningBudget",
             "StockOptions"],
            "Ödeme altyapımızın işlem servislerini geliştirecek kıdemli bir backend geliştirici arıyoruz.\n\n"
            "Gereksinimler:\n- Go ile en az 4 yıl\n- PostgreSQL ve mesaj kuyrukları\n- Yüksek trafikli ve tutarlılık "
            "isteyen sistemler", "software", 12, None, 8),
        job("risk", "Risk Analisti", "Risk", "İstanbul", "Mid", "Hybrid", None,
            ["PrivateHealthInsurance", "MealCard", "FlexibleHours", "LearningBudget"],
            "Üye işyeri başvurularını ve şüpheli işlemleri inceleyecek bir risk analisti arıyoruz.\n\n"
            "Gereksinimler:\n- Bankacılık ya da ödeme sektöründe risk deneyimi\n- SQL ile veri sorgulama\n"
            "- Dolandırıcılık önleme süreçleri bilgisi", "finance", 9, None, 6),
        job("ios", "Mobil Geliştirici (iOS)", "Mühendislik", "İstanbul", "Mid", "Remote", (100000, 130000),
            ["PrivateHealthInsurance", "HomeOfficeAllowance", "FlexibleHours", "LearningBudget", "StockOptions"],
            "Üye işyerlerimizin kullandığı iOS uygulamasını geliştirecek bir ekip arkadaşı arıyoruz.\n\n"
            "Gereksinimler:\n- Swift ve SwiftUI ile en az 3 yıl\n- App Store yayın süreci\n- Ödeme ya da finans "
            "uygulaması deneyimi artı", "software", 6, None, 5),
    ],
}

COMPANIES = [KERVAN, ATLAS, MAVI_LIMAN, POYRAZ]

ASCII = str.maketrans("çğıöşüÇĞİÖŞÜâÂ", "cgiosuCGIOSUaA")


def before_start(days):
    return STARTED_AT - timedelta(days=days)


# A time outside working hours moves to a little after the next opening.
def working_hours(at, rng):
    local = at + TURKISH_TIME
    if local.weekday() < SATURDAY and OFFICE_OPENS_HOUR <= local.hour < OFFICE_CLOSES_HOUR:
        return at
    day = local.date() + timedelta(days=0 if local.hour < OFFICE_OPENS_HOUR else 1)
    while day.weekday() >= SATURDAY:
        day += timedelta(days=1)
    opens = datetime(day.year, day.month, day.day, OFFICE_OPENS_HOUR, tzinfo=timezone.utc) - TURKISH_TIME
    return opens + timedelta(hours=rng.uniform(0.2, 3))


def make_people(rng):
    """Candidates for each family of jobs, enough that each applies to about two jobs."""
    names = [(first, last, gender) for gender, firsts in (("f", FIRST_NAMES_FEMALE), ("m", FIRST_NAMES_MALE))
             for first in firsts for last in LAST_NAMES]
    rng.shuffle(names)
    people = {}
    for family in FAMILIES:
        jobs = [j for c in COMPANIES for j in c["jobs"] if j["family"] == family]
        total = sum(j["applicants"] for j in jobs)
        size = max(max(j["applicants"] for j in jobs), math.ceil(total / APPLICATIONS_PER_CANDIDATE))
        people[family] = [person(family, names.pop(), rng) for _ in range(size)]
    return people


def person(family, name, rng):
    first, last, gender = name
    data = FAMILIES[family]
    role_title, cv_title, cv_lines, skills = rng.choice(data["roles"])
    years = rng.randint(1, 12)
    birth_year = STARTED_AT.year - 23 - years - rng.randint(0, 3)
    city = rng.choice(data["cities"])
    employer, previous = rng.sample(data["employers"], 2)
    school, school_en = rng.choice(SCHOOLS)
    department, department_en = rng.choice(data["departments"])
    graduated = STARTED_AT.year - years - rng.randint(0, 1)
    current_years = min(years, rng.randint(1, 5))
    current_start = STARTED_AT.year - current_years
    # Folded before lowering: "İ".lower() keeps a combining dot.
    email = f"{first}.{last}".translate(ASCII).lower() + "@example.test"
    someone = {
        "label": f"Candidate ({first} {last}, {role_title})", "email": email, "firstName": first, "lastName": last,
        "family": family, "years": years, "employer": employer, "applicationCount": 0,
    }
    if rng.random() < PROFILE_RATE:
        someone["profile"] = {"phoneNumber": f"+90555{rng.randrange(10 ** 7):07d}", "country": "Türkiye",
                              "city": city, "birthDate": f"{birth_year}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}",
                              "drivingLicenses": ["B"] if rng.random() < DRIVING_LICENCE_RATE else []}
        if gender == "m":
            age = STARTED_AT.year - birth_year
            someone["profile"]["militaryStatus"] = ("Postponed" if age < 26 else
                                                    rng.choice(["Completed"] * 6 + ["Exempt"]))
    if rng.random() < RESUME_RATE:
        experiences = [{"company": employer, "position": role_title, "startedOn": f"{current_start}-{rng.randint(1, 12):02d}-01",
                        "endedOn": None}]
        if years - current_years >= 2:
            experiences.append({"company": previous, "position": role_title,
                                "startedOn": f"{current_start - (years - current_years)}-09-01",
                                "endedOn": f"{current_start - 1}-12-01"})
        someone["resume"] = {
            "experiences": experiences,
            "educations": [{"level": "Bachelor", "school": school, "department": department,
                            "startedOn": f"{graduated - 4}-09-01", "endedOn": f"{graduated}-06-01"}]}
    if rng.random() < PROFILE_COVER_LETTER_RATE:
        someone["coverLetter"] = PROFILE_COVER_LETTER.format(years=years, field=data["field"])
    full_name = f"{first} {last}".translate(ASCII)
    someone["cv"] = [full_name, f"{cv_title} - {city.translate(ASCII)}, Turkey", email, "", "SUMMARY",
                     f"{cv_title} with {years} years of experience.", "", "EXPERIENCE",
                     f"{cv_title}, {employer.translate(ASCII)} ({current_start} - present)", *cv_lines]
    if years - current_years >= 2:
        someone["cv"].append(f"{cv_title}, {previous.translate(ASCII)} "
                             f"({current_start - (years - current_years)} - {current_start - 1})")
    someone["cv"] += ["", "EDUCATION", f"BSc {department_en}, {school_en}, {graduated}", "", "SKILLS", skills]
    return someone


def least_busy(pool, count, rng):
    order = sorted(pool, key=lambda p: (p["applicationCount"], rng.random()))
    chosen = order[:count]
    for p in chosen:
        p["applicationCount"] += 1
    return chosen


def plan(people, rng):
    """Every application with the steps that happen to it, each step with the time it should have."""
    applications = []
    for company in COMPANIES:
        planned = [a for j in company["jobs"] for a in plan_job(company, j, people[j["family"]], rng)]
        pick_outcomes(company, planned, rng)
        for application in planned:
            if not application["hire"]:
                application["steps"] = story(application, rng)
        applications += planned
    return applications


# A filled job closes after its hire, so the hire's story is planned first and the others apply before it.
def plan_job(company, job, pool, rng):
    published = working_hours(before_start(job["publishedDaysAgo"]), rng)
    job["publishedAt"] = published
    job["createdAt"] = working_hours(published - timedelta(days=rng.uniform(1, 4)), rng)
    applicants = least_busy(pool, job["applicants"], rng)
    applications = [{"company": company, "job": job, "person": p, "hire": False, "withdrawn": False,
                     "responded": False} for p in applicants]
    if job["closes"] == "filled":
        hire = min(applications, key=lambda a: a["person"]["applicationCount"])
        hire.update(hire=True, responded=True, appliedAt=published + timedelta(days=rng.uniform(0.5, 5)))
        hire["steps"] = story(hire, rng)
        job["hiredAt"] = hire["steps"][-1][1]
        job["closedAt"] = working_hours(job["hiredAt"] + timedelta(days=rng.uniform(0.3, 1.5)), rng)
        last_applied = job["closedAt"] - timedelta(days=0.3)
    elif job["closes"] == "expired":
        job["closedAt"] = published + timedelta(days=PUBLICATION_DAYS)
        last_applied = job["closedAt"] - timedelta(hours=6)
    else:
        last_applied = STARTED_AT - timedelta(hours=3)
    window = last_applied - published
    for application in applications:
        if not application["hire"]:
            # Most applications come in the first days of a posting.
            application["appliedAt"] = published + timedelta(hours=1) + window * rng.random() ** 1.6
    return applications


def pick_outcomes(company, applications, rng):
    withdrawable = [a for a in applications
                    if not a["hire"] and a["appliedAt"] <= before_start(WITHDRAWABLE_AFTER_DAYS)]
    for application in rng.sample(withdrawable, company["withdrawals"]):
        application["withdrawn"] = True
    counted = [a for a in applications if a["appliedAt"] <= before_start(COUNTED_AFTER_DAYS) and not a["withdrawn"]]
    answered = math.ceil(company["responseRate"] * len(counted))
    hires = [a for a in counted if a["hire"]]
    for application in hires + rng.sample([a for a in counted if not a["hire"]], answered - len(hires)):
        application["responded"] = True
    for application in applications:
        if application not in counted and not application["withdrawn"]:
            application["responded"] = rng.random() < company["recentResponseRate"]


def story(application, rng):
    company, job, someone = application["company"], application["job"], application["person"]
    steps = [("apply", application["appliedAt"], None)]

    def add(kind, days, extra=None):
        at = steps[-1][1] + timedelta(days=days)
        if kind == "schedule":
            earliest = max(steps[-1][1], LATEST_STEP - timedelta(days=BOOKED_WITHIN_DAYS))
            at = earliest + max(LATEST_STEP - earliest, timedelta(0)) * rng.random()
        steps.append((kind, working_hours(at, rng) if kind in COMPANY_STEPS else at, extra))

    def opened():
        add("view", rng.uniform(*company["openDelayDays"]))
        if "profile" in someone and rng.random() < PROFILE_LOOK_RATE:
            add("profile", rng.uniform(3, 30) / (24 * 60))
        if rng.random() < CV_DOWNLOAD_RATE:
            add("cv", rng.uniform(3, 30) / (24 * 60))

    if application["hire"]:
        opened()
        for kind, extra in HIRE_PATH:
            add(kind, rng.uniform(*company["stepGapDays"]), extra)
    elif application["withdrawn"]:
        if rng.random() < 0.5:
            opened()
        add("withdraw", rng.uniform(1, 6))
    elif application["responded"]:
        opened()
        paths, weights = zip(*ANSWER_PATHS[job["closes"]])
        for kind, extra in rng.choices(paths, weights)[0]:
            add(kind, rng.uniform(*company["stepGapDays"]), extra)
    elif rng.random() < UNANSWERED_VIEW_RATE:
        add("view", rng.uniform(*company["openDelayDays"]))

    planned = []
    for kind, at, extra in steps:
        if at > LATEST_STEP:
            break
        if kind == "reject":
            extra = FILLED_REASON if job.get("hiredAt") and at > job["hiredAt"] else rng.choice(REJECTION_REASONS)
        elif kind == "schedule":
            extra = {"daysAhead": rng.randint(1, 6), "hourUtc": rng.choice([7, 9, 11]), "minutes": rng.choice([45, 60]),
                     "type": FAMILIES[job["family"]]["interview"]}
        planned.append((kind, at, extra))
    application["coverLetter"] = cover_letter(application, rng)
    return planned


def cover_letter(application, rng):
    if rng.random() >= COVER_LETTER_RATE:
        return None
    someone = application["person"]
    return rng.choice(COVER_LETTERS).format(years=someone["years"], field=FAMILIES[someone["family"]]["field"],
                                            company=application["company"]["shortName"], employer=someone["employer"])


def per_ip_limit_raised():
    body = {"email": f"probe-{uuid.uuid4().hex}@example.test", "password": "not-a-password"}
    return all(call("POST", "/api/v1/auth/login", body, retry_rate_limit=False)[0] != 429
               for _ in range(PROBE_REQUESTS))


def token(owner, login):
    if time.monotonic() - owner["tokenAt"] > TOKEN_REFRESH_SECONDS:
        owner["token"], owner["tokenAt"] = login(owner), time.monotonic()
    return owner["token"]


def perform(kind, application, extra):
    company, job, someone = application["company"], application["job"], application["person"]
    if kind == "apply":
        application["id"] = apply(token(someone, candidate_login), company, job["key"], application["coverLetter"],
                                  phone=someone.get("profile", {}).get("phoneNumber"))["id"]
        return
    if kind == "withdraw":
        ok(call("POST", f"/api/v1/candidate/applications/{application['id']}/withdraw",
                token=token(someone, candidate_login)), "withdraw")
        return
    session = token(company, company_login)
    path = f"/api/v1/applications/{application['id']}"
    if kind == "view":
        ok(call("GET", path, token=session), "open application")
    elif kind == "profile":
        ok(call("GET", f"{path}/candidate-profile", token=session), "candidate profile")
    elif kind == "cv":
        ok(call("GET", f"{path}/cv-download-url", token=session), "CV download")
    elif kind == "move":
        ok(call("POST", f"{path}/move-stage", {"targetStageId": stage_id(job, extra, session)}, session),
           f"move to {extra}")
    elif kind == "reject":
        ok(call("POST", f"{path}/reject", {"reason": extra}, session), "reject")
    elif kind == "hire":
        ok(call("POST", f"{path}/hire", token=session), "hire")
    elif kind == "schedule":
        day = datetime.now(timezone.utc) + timedelta(days=extra["daysAhead"])
        while day.weekday() >= SATURDAY:
            day += timedelta(days=1)
        when = day.replace(hour=extra["hourUtc"], minute=0, second=0, microsecond=0)
        ok(call("POST", "/api/v1/interviews", {
            "applicationId": application["id"], "type": extra["type"],
            "scheduledAtUtc": when.isoformat().replace("+00:00", "Z"), "durationMinutes": extra["minutes"],
            "interviewerUserIds": [user_id(session)], "notes": INTERVIEW_NOTES[extra["type"]]}, session),
           "schedule the interview")


# A job's pipeline is made with its first application, so its stages are read on the first move.
def stage_id(job, name, session):
    if name not in job["stages"]:
        stages = ok(call("GET", f"/api/v1/jobs/{job['id']}/stages", token=session), "stages")
        job["stages"] = {s["name"]: s["id"] for s in stages}
    return job["stages"][name]


# Runs every step in the order it should have happened, noting when each was sent on the containers' clock.
def run_timeline(applications, clock_offset):
    events = [(at, kind, a, extra) for a in applications for kind, at, extra in a["steps"]]
    events += [(j["closedAt"], "close", (c, j), None) for c in COMPANIES for j in c["jobs"] if j.get("closedAt")]
    events.sort(key=lambda e: e[0])
    steps = []
    last_sent = {}
    for at, kind, subject, extra in events:
        if kind == "close":
            company, job = subject
            reason = "Filled" if job["closes"] == "filled" else "Cancelled"
            ok(call("POST", f"/api/v1/jobs/{job['id']}/close", {"reason": reason}, token(company, company_login)),
               f"close {job['key']}")
            continue
        wait = STEP_SPACING_SECONDS - (time.monotonic() - last_sent.get(id(subject), -math.inf))
        if wait > 0:
            time.sleep(wait)
        sent = datetime.now(timezone.utc) + clock_offset
        perform(kind, subject, extra)
        last_sent[id(subject)] = time.monotonic()
        steps.append((subject["id"], kind, sent, at))
        if len(steps) % PROGRESS_EVERY_STEPS == 0:
            print(f"  {len(steps)} of {len(events)} steps", flush=True)
    return steps


def job_dates():
    rows = []
    for company in COMPANIES:
        for job in company["jobs"]:
            # The API can't close a job as expired, so the reason is set here.
            reason = "Expired" if job["closes"] == "expired" else None
            rows.append((job["id"], job["createdAt"], job["publishedAt"],
                         job["publishedAt"] + timedelta(days=PUBLICATION_DAYS), job.get("closedAt"), reason))
    return rows


def account_dates(people, applications, rng):
    first_applied = {}
    for application in applications:
        email = application["person"]["email"]
        first_applied[email] = min(first_applied.get(email, application["appliedAt"]), application["appliedAt"])
    return [(p["email"], first_applied.get(p["email"], STARTED_AT) - timedelta(days=rng.uniform(0.5, 20)))
            for p in people]


def tenant_dates(rng):
    return [(c["slug"], c["email"], min(j["createdAt"] for j in c["jobs"]) - timedelta(days=rng.uniform(10, 40)))
            for c in COMPANIES]


def seed_history_set():
    if not per_ip_limit_raised():
        print("Skipping the history set: it needs a higher per-IP rate limit, see the top of seed.py.")
        return
    rng = random.Random(RANDOM_SEED)
    people = make_people(rng)
    applications = plan(people, rng)
    everyone = [p for pool in people.values() for p in pool]
    print(f"sign-ins saved to {save_sign_ins(COMPANIES, everyone, fresh=False)}")

    for company in COMPANIES:
        company["token"], company["tokenAt"] = company_session(company), time.monotonic()
        for key, created in create_jobs(company["token"], company).items():
            next(j for j in company["jobs"] if j["key"] == key).update(id=created["id"], stages={})
        print(f"{company['companyName']}: {len(company['jobs'])} jobs")
    for someone in everyone:
        someone["token"], someone["tokenAt"] = with_profile(someone), time.monotonic()
        upload_profile_cv(someone["token"], someone)
    print(f"{len(everyone)} candidates")

    steps = run_timeline(applications, backdate.server_clock_offset())
    time.sleep(CONSUMER_SETTLE_SECONDS)
    backdate.rewrite(steps, job_dates(), account_dates(everyone, applications, rng), tenant_dates(rng))
    oldest = max(j["publishedDaysAgo"] for c in COMPANIES for j in c["jobs"])
    print(f"{len(applications)} applications, moved back up to {oldest} days")
