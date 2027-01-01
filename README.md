<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
  <img src="docs/logo-light.svg" alt="atStep" width="260">
</picture>

**Türkçe** · [English](README.en.md)

atStep, birden çok şirketin aynı sistemde işe alım yaptığı bir başvuru takip uygulamasıdır. Şirketler
ilan açar, başvuruları aşama aşama ilerletir ve mülakat planlar. Adaylar tek hesapla istedikleri şirkete
başvurur ve başvurularının hangi aşamada olduğunu görür.

Görsellerdeki şirketler ve kişiler kurgusaldır.

![atStep bilgisayar, tablet ve telefonda](docs/screenshots/cover.png)

## Ekran görüntüleri

| İlan arama | Başvuru takibi (aday) |
|---|---|
| ![İlan arama](docs/screenshots/job-search.png) | ![Başvuru takibi (aday)](docs/screenshots/application-tracking.png) |

| Başvuru panosu (şirket) | Şirket sayfası |
|---|---|
| ![Başvuru panosu (şirket)](docs/screenshots/applications-board.png) | ![Şirket sayfası](docs/screenshots/company-page.png) |

| Görüntülü mülakat | Koyu tema |
|---|---|
| ![Görüntülü mülakat](docs/screenshots/interview-call.png) | ![Koyu tema](docs/screenshots/dark-theme.png) |

## Özellikler

**Adaylar**
- İlanları ülke, şehir, çalışma şekli ve deneyim seviyesine göre arama
- Başvurunun geçtiği her aşamayı, şirketin profili ve CV'yi ne zaman açtığını görme
- Başvuruyu geri çekme, hesabı dondurma veya silme

**Şirketler**
- İlan yönetimi, tablo ve pano görünümünde başvurular, aday arama
- CV'yi yapay zekâ ile özetleme, ilana uyan ve eksik kalan nitelikleri listeleme
- Mülakat planlama, hatırlatma ve değerlendirme
- Ekip daveti ve rol bazlı yetki
- Başvuruların en az %75'ine dönüş yapan şirketlere geri dönüş rozeti

**Ortak**
- Tarayıcıda dört kişiye kadar görüntülü mülakat, ekran paylaşımı ve sohbet
- Türkçe ve İngilizce arayüz, açık ve koyu tema, telefona uyumlu ekranlar

## Teknolojiler

| Katman | Kullanılanlar |
|---|---|
| Backend | .NET 9, ASP.NET Core, EF Core, MassTransit, SignalR, Hangfire |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query |
| Veri | PostgreSQL, MongoDB, Redis, MinIO |
| Mesajlaşma ve görüşme | RabbitMQ, WebRTC, coturn |
| İzleme | Serilog, Seq, OpenTelemetry, Jaeger, Prometheus, Grafana |
| Test | xUnit, Vitest, Playwright, k6 |

## Mimari

Backend modüler monolittir: tek uygulama olarak çalışır, içi altı modüle ayrılır. Her modülün Domain,
Application, Infrastructure ve Api projeleri ve kendi veritabanı şeması vardır.

```mermaid
flowchart LR
    Web[React uygulaması] -->|REST, SignalR| Api[ASP.NET Core API]
    Api --> Modules[Tenants, Jobs, Applications,<br/>Interviews, CandidateAccounts, Notifications]
    Modules --> Postgres[(PostgreSQL)]
    Modules --> Mongo[(MongoDB)]
    Modules --> Redis[(Redis)]
    Modules --> Minio[(MinIO)]
    Modules <-->|olaylar| Rabbit[[RabbitMQ]]
```

- **Modül sınırları:** Modüller birbirine doğrudan erişmez, `src/Shared` altındaki arayüzler ve olaylar
  üzerinden konuşur. Mimari testleri bu kuralı her PR'da denetler.
- **Şirket verisinin ayrılması:** EF Core sorgu filtreleri, bir şirketin başka bir şirketin verisini
  görmesini engeller.
- **Olay kaybını önleme:** Başvuru olayları, başvuruyla aynı veritabanı işleminde kaydedilir (outbox).
  RabbitMQ o anda kapalıysa olay sonra gönderilir.
- **CV işleme:** PDF'ler ayrı bir süreçte okunur, bozuk bir dosya API'yi düşürmez.
- **Görüşme gizliliği:** Görüşme trafiği coturn üzerinden geçer, katılımcılar birbirinin IP adresini görmez.

## Çalıştırma

Docker gerekir. Örnek veri için ayrıca Python 3 gerekir.

1. `.env.example` dosyasını `.env` adıyla kopyalayın. `JWT_SECRET` (en az 32 karakter) ve
   `DATA_PROTECTION_CERT_PASSWORD` değerlerini doldurun.
2. Aynı parolayla sertifikayı oluşturun ve uygulamayı başlatın:

```bash
DATA_PROTECTION_CERT_PASSWORD=<parola> bash scripts/new-dataprotection-cert.sh
docker compose --profile app up -d --build
python tools/demo-seed/seed.py   # isteğe bağlı, örnek veri
```

| Adres | İçerik |
|---|---|
| http://localhost:8080 | Web uygulaması |
| http://localhost:5236 | API |
| http://localhost:8025 | Gönderilen e-postalar (Mailpit) |

Örnek hesapların giriş bilgileri `secrets/demo-accounts-<api host>.txt` dosyasına yazılır. CV analizi için
`.env` içinde `LLM_API_KEY` gerekir (Groq'un ücretsiz anahtarı yeterlidir).

Kaynak koddan çalıştırma ve örnek verinin ayrıntıları: [docs/development.md](docs/development.md)

## Testler

```bash
dotnet test tests/Ats.UnitTests
dotnet test tests/Ats.ArchitectureTests
dotnet test tests/Ats.IntegrationTests       # Docker gerekir
dotnet test tests/Ats.Api.IntegrationTests   # Docker gerekir
cd src/Ats.Web && npm install && npm test
```

Uçtan uca testler ve yük testi: [docs/development.md](docs/development.md)

## Sunucuya kurulum

Tek bir Linux sunucuda Docker Compose ve Caddy ile çalışır: [docs/deployment.md](docs/deployment.md)
