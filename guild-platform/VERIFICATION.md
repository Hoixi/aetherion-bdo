# Doğrulama — 4 Aralık 2026

## Savaş raporuna dönüş ve otomatik savaşlar

- Savaştan açılan ortak rapor sayfasında kapsam/savaş seçimi, arama, guild filtreleri ve ortalama kutuları kaldırıldı. Genel `/reports` sayfasında seçimler korunur. Seçili savaş detayına ve yetkiye bağlı parti sayfasına doğrudan dönüş vardır.
- `node guild-platform/tests/report-navigation-qa.cjs`: savaş → rapor → parti ve savaş detayına dönüş, gereksiz blokların olmaması, genel rapor kontrollerinin korunması ve 1440/375px taşma kontrolü başarılı.
- `node guild-platform/tests/automation-qa.cjs`: ayarlarda plan ekleme/kaydetme, demo kalıcılığı, guild'e özel endpoint, demo anahtarı üretmeme, eksik anahtara HTTP 401 ve responsive kontrol başarılı.
- Build, lint, type-check ve **37/37** test başarılı. Otomasyon testleri ayrıca izole gerçek PostgreSQL 17 veritabanında geçti: Türkiye saati, gece yarısı, zaman penceresi, eşzamanlı altı tetiklemede tek savaş, çakışan planlar, silinen savaşı tekrar açmama, anahtar yenileme, guild sınırı ve yetki iptali.
- cron-job.org hesabında canlı iş oluşturulmadı, gerçek Discord'a gönderim yapılmadı. Kurulum: `docs/AUTOMATIC-WARS.md`.

## Üst menü güncellemesi

`node guild-platform/tests/navigation-qa.cjs` başarılı: tıklamadan mouse ile açılma, alt menüye geçerken açık kalma, dışarı çıkınca kapanma, tüm alt bağlantılarda SVG ikon, Enter/Escape ve mobil dokunma. Güncel build, lint, type-check ve 35 birim testi geçti. Bağımsız uygulamanın kendi Next/React kurulumu kullanılsın diye kök `platform:*` komutları `guild-platform` paketine yönlendirilir.

- `npm run platform:build`: başarılı; 31 rota ve oturum middleware’i. Sayfalar sunucuda dinamik çizilir; canlı/demo modu başlangıçta doğru uygulanır. Ana sayfa first-load JS yaklaşık 125kB, ortak JS 87.8kB.
- `npm run platform:lint`: hata/uyarı yok.
- `npm run platform:check`: TypeScript başarılı.
- `npm run platform:test`: 25/25 test başarılı; domain, SQLite izolasyonu, tek kullanımlık kodlar, savaş düzenleme/silme/otomatik atama ve gerçek PNG üretimi.
- `node guild-platform/tests/browser-qa.cjs`: izole Chrome profilinde başarılı; tarayıcı runtime hatası yok.

Tarayıcıda doğrulananlar: ittifak ismi kaydı ve yenileme sonrası kalıcılık; müttefik görünümünde salt okunur durum; dialog Escape; 21 ikon; isim değiştiğinde canlı önizleme; parti oluşturma ve oyuncu ataması; kadro görselinde ikonlar; kendi guild üye listesi; eski harita karolarının yüklenmesi; harita noktasının kaydı; demo koduyla yeni guild açılması. Yeni giriş, karakter, takvim, rapor, sıralama, bağlantı, duyuru ve başvuru sayfaları 1440/375px genişlikte kontrol edildi. Karakter ve duyuru kaydı, sıralama/parti PNG endpoint’i ve Blob önizlemeleri üretim çıktısında geçti.

`npx tsx guild-platform/tests/live-http-qa.ts`: üretim çıktısını izole 3101 portunda, geçici SQLite ve testte imzalanmış oturumlarla başlattı. Girişsiz API 401, başka guild 403, yanlış origin 403 ve üye yönetim işlemi 403 döndü. Guild → savaş → karakter → katılım → parti → oyuncu ataması → PNG akışı başarılı. Üye daveti başarıyla tüketildi. Gerçek Discord ağına çıkılmadı; gerçek OAuth taklit edilmiş gibi sunulmaz.

Ana sayfa genişlikleri 1440, 768 ve 375px: yatay taşma yok. 375px harita ve ayarlar da taşma kontrolünden geçti. Ekran görüntüleri yerel, git dışında `.qa/nodebase-desktop.png` ve `.qa/nodebase-mobile.png` altında. Chrome QA betiği Windows Chrome kurulumunu kullanır; diğer işletim sistemlerinde tarayıcı yolu uyarlanmalıdır.

Sınırlar: yeni botun gerçek OAuth dönüşü, bot izinleri ve gerçek kanala gönderim kullanıcıyla birlikte kontrol edilecek. Bu aşamada hiçbir Discord mesajı gönderilmedi. Canlı mod oturum/üyelik doğrulaması ve kalıcı SQLite deposuna bağlıdır; varsayılan yerel önizleme demo modunda kalır. Eski Prisma veritabanına migration veya veri yazımı yapılmadı. Yeni SQLite tabloları ilk kullanımda otomatik oluşur; kalıcı disk ve Node 24.15+ gerekir. Kurulum ayrıntıları README ve docs/DISCORD-SETUP.md içinde.

Son derleme hatasız. Kilit dosyası kontrolünde npm audit 8 bağımlılık uyarısı bildirdi; üretim yayını öncesi sürüm güncellemesi gereği README’de açıklanır. Canlı siteye yayın yapılmadı.


2026-12-04 additions: TypeScript, lint, production build and 25 domain tests pass. Browser QA covers custom role creation with report-only permission, default alliance, player inspection, member filtering/list view, read-only allied profiles, war participation/decline, optional report zero vs unknown, 1920px character banner source and PNG previews. Widths 1440, 768 and 375px have no horizontal overflow or runtime exceptions.

The isolated live HTTP harness also verifies owner-only role management, report-only member privileges, forbidden party creation, and revocation after role deletion. All checks use isolated fixtures and signed test sessions; Discord network calls: zero. Role data and optional report/response fields extend the new workspace JSON without an old Prisma migration.

Changed areas: permissions/role-actions/server role sync and roles API/page; report importer/views and profile aggregation; war RSVP/detail tabs; party readiness/inspection; member directory; original class banner assets; responsive component styles. Real Discord OAuth and bot integration remain scheduled for joint verification.


Spacing review (2026-12-04): updated `src/app/globals.css` to separate player names/classes, character choices, settings row headings/descriptions, adjacent settings cards, card headings/forms and import help sections. No data model or permission changes. `tests/spacing-audit.cjs` checks 20 routes at 1440/768/375px for touching text, adjacent panels, horizontal overflow and runtime exceptions; screenshots and measurements go to the ignored `.qa` directory.


Party visibility (2026-12-04): removed all party cards from the dashboard. Guild owner, commander or a custom role with `party.manage` can view parties. Normal and report-only members receive empty party arrays from live workspace responses; party tabs, assignment labels, deep links and PNG previews are unavailable. Party image rendering rejects unauthorized access with 403. Discord sharing does not unlock web visibility. No migration required.

Validation: production build, lint, type-check and 27/27 domain tests passed. Isolated live HTTP checks verify member workspace redaction and party image 403. `tests/party-visibility-qa.cjs` verifies owner access, no home party cards, member deep-link denial and hidden tabs/assignment badges. No Discord network calls.


Original war map (2026-12-04): ported the world map component, projection, node registry and client-derived fort anchors from the old `/savas-haritasi` implementation. Added cached fixed-origin tile delivery, node search/filters/focus, guild markers and routes, and a `/savas-haritasi` alias. Legacy Edania markers remain available separately. Build, lint, TypeScript and 29 tests pass. `tests/world-map-qa.cjs` verified actual 128px game tiles, Bartali node search/focus, world-marker persistence, invalid tile coordinates, desktop/mobile overflow and zero runtime errors. Screenshots: `.qa/world-map-1440.png` and `.qa/world-map-375.png`. World tiles depend on the existing tile server or a configured separate origin; see README.


Zeta release (2026-12-04): independent report modes and full-cover podiums; simplified old-style navigation; supplied Zeta logo; four original-resolution rotating login wallpapers; inline roster inspection and drag/drop; alliance Discord setup and routing; preserved old bot command inventory with /profile alias, PNGs, RSVP buttons/modals, group activities, DM options, optional scheduled events and authenticated voice bridge. Bot jobs persist in SQLite and interactions use native Ed25519 validation with deferred responses. Automatic web war notifications are queued atomically with state changes.

Validation: build/lint/type-check successful; 35 unit/domain/integration tests passed. Bot worker tests use mocked Discord responses and verify profile PNG attachments, authorization, idempotent commands, persistent jobs, single-channel messages, scheduled events and deletion. Live isolated HTTP tests cover signed PING, invalid signatures, OAuth-protected API boundaries and anonymous wallpaper discovery. Full browser QA passed. Targeted Zeta QA verified the actual supplied logo, four 1600px originals, 10-second rotation, menu, inline player inspection, drag into parties/back to pool, and alliance setting persistence. Screenshots: `.qa/zeta-login.png`, `.qa/zeta-roster-inline.png`, `.qa/zeta-alliance-1440.png`, `.qa/zeta-alliance-375.png`.

Remaining external verification: real Discord OAuth, application public endpoint reachability, bot/channel permissions, slash commands, DM delivery, scheduled events and voice gateway. These require the new user's application and an agreed live test; none were represented as already verified. No original Prisma migration or live deployment performed.
