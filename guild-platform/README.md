# Zeta — Guild Operations

Eski BDO uygulamasından bağımsız, üst menülü guild/ittifak yönetimi. Next.js 14, React 18, TypeScript, Lucide, Leaflet, NextAuth ve Sharp kullanır. **Node 24.15 veya üstü gerekir** (yerleşik SQLite).

## Çalıştırma

Depo kökünden `npm run platform:dev`; adres http://localhost:3100.

Bağımsız klasörde: `npm ci`, ardından `npm run dev`. İlk açılış demo modudur; örnek veriler tarayıcıda saklanır. `.env.example` kopyalanıp sunucu ayarları tamamlandığında `NODEBASE_MODE=live` ile Discord oturumu ve SQLite kaydı kullanılır. Demo verileri canlı guild’lere aktarılmaz.

Kontroller: `npm run platform:check`, `npm run platform:lint`, `npm run platform:test`, `npm run platform:build`. Üretim çıktısını başlatmak için `npm run start --prefix guild-platform`.

## İşlevler

- Discord giriş ve hata ekranı; guild oluşturma/üye davetiyle katılma onboarding’i.
- Guild’e özel alan; kendi guild’in, müttefik ve ittifak görünümü. İttifak adı düzenleme ve ayrılma; özel savaşlar karşı guild’e açılmaz.
- Tek kullanımlık platform, üye ve ittifak kodları. Kodlar hash’lenir, 7 gün geçerlidir ve transaction içinde tüketilir.
- Savaş oluşturma/düzenleme/silme, takvim, savaş sonucu ve hazırlık notu.
- Katılım listesi, kapasite koruyan dengeli otomatik yerleştirme, select veya sürüklemeyle parti ataması, lider ve kayıtlı alternatif karakter seçimi.
- 8 parti şablonu, 21 kontrollü SVG ikon, kategori/arama, 10 hazır renk + HEX ve canlı önizleme.
- Kendi karakterini/speclerini, AP/DP ve en fazla 5 alternatifi kaydetme.
- Üye arama/filtreleme ve atomik CSV üye aktarımı.
- Savaş raporu aktarımı; son 5 tamamlanmış raporlu savaşın toplam hasar sıralaması. İlk üç için büyük karakter kartları.
- Ana sayfada kişisel AP/DP/GS/sıra/hasar/kale hasarı/KÖ/katılım, guild/ittifak toplamları.
- Performans puanı: %60 K/(K+Ö) + %40 katılım; kayıtsız veriler için puan üretilmez.
- Eski Edania haritasında nokta ekleme/silme, koordinat formu ve rota.
- Guild kimliği, duyurular, başvuru değerlendirme, dışa aktarım ve son işlemler.
- Yeni Discord bağlantı ayarları; botun sunucusunu ve kanal aidiyetini API’den doğrulama; guild’e özel tek kullanımlık davetler.
- Parti/sıralama PNG önizleme ve indirme. Bulanık eski wallpaper + karakter portreleri + gerçek parti ikon/renkleri. Gönderim aynı PNG üreticisini kullanır ve ayrı onay ister.

Kullanıcının isteğiyle **Build/eşya/kristal/optimizer, Tier List, Forum, Yama Notları ve GeoGuessr alınmadı**. Eski uygulama kodu korunur. Tek guild’e bağlı eski Sesli/Companion bağlantıları ilk sürümün menüsünden çıkarıldı; yeni platform eski servislere bağlı değildir.

## Veri biçimleri

Üye CSV: `name,classId,spec,ap,dp`. classId eski uygulamanın `classes.ts` kimliklerinden; spec `awakening` veya `succession`. En fazla 100 satır; basit virgülle ayrılmış biçim, tırnak içi virgül desteklenmez.

Rapor CSV: `playerId,damage,castleDamage,kills,deaths,attended`. Katılım 0/1; sayılar sıfır veya pozitif tam sayı. Oyuncu seçilen savaşın katılımcısı olmalı. Aynı savaş yeniden aktarılınca raporları atomik olarak yenilenir. Gerçekleşmemiş savaşlar sıralamaya girmez. Hasar sıralaması toplam hasardır; saniye verisi olmadığı için DPS diye etiketlenmez.

## Sunucu ve kalıcılık

Canlı API her istekte Discord oturumundan actor kimliğini alır; istemcinin gönderdiği role veya actor bilgisine güvenmez. Yazma işlemlerinde origin doğrulaması, şema doğrulaması, oran sınırı ve domain yetki kontrolleri uygulanır. İstemciden komple workspace yüklemesi canlı modda kabul edilmez; yalnızca izinli komutlar yürütülür. Müttefik görünümü salt okunurdur.

SQLite `NODEBASE_DATABASE_PATH` üzerinde otomatik açılır. `workspace`, `access_codes`, `delivery_log`, `rate_limits` tabloları ilk kullanımda oluşturulur. **Eski Prisma veritabanına migration veya yazma yapılmaz.** SQLite transaction ve WAL kullanılır. Bu kurulum kalıcı diskli tek sunucu içindir; serverless/geçici dosya sistemi için uygun değildir. Veritabanı yolunu mutlak verin, diski yedekleyin ve ölçekleme öncesi merkezi DB adapter’ına geçin. Veri deposu şu aşamada transaction’lı tek workspace belgesi kullanır; büyük ölçek için ilişkisel tablolara ayrılmalıdır.

Platform kodu: `npm run code:issue --prefix guild-platform`. Komut projenin `.env.local` ve `.env` dosyalarını da okur; süreç ortamındaki değerler önceliklidir. Göreli database path `guild-platform` klasörüne göre çözülür; depo kökünden veya bağımsız klasörden çalıştırmak aynı dosyayı kullanır. Yayında mutlak ve kalıcı bir yol tercih edin. Kod standart çıktıda yalnızca yöneticiye gösterilir.

Demo: `NODEBASE-DEMO` yeni alan açar (5 alan), `VANGUARD-ALLY` ittifak davetidir; Vanguard başka ittifaktan serbest bırakıldıktan sonra kullanılabilir. Bu sabitler canlı kod doğrulamasında kabul edilmez.

## Discord

[Kurulum ve birlikte yapılacak testler](docs/DISCORD-SETUP.md). Yeni botun gerçek bilgileri henüz eklenmedi. Gerçek OAuth ve Discord gönderimi kullanıcıyla birlikte kontrol edilecek; bu aşamada dışarıya mesaj gönderilmedi. Önizleme/indirme bot olmadan çalışır. Savaş duyuruları kalıcı kuyrukla oluşturulur/güncellenir; isteğe bağlı Discord zamanlanmış etkinlikleri desteklenir. Guild sahibi özel roller ve Discord rol eşlemeleri tanımlar; doğrulanmış bot üyeliği en yüksek öncelikli rolü uygular. Manuel atamalar önceliklidir. Discord doğrulanamadığında otomatik yönetim yetkisi kaldırılır.

## Dosyalar ve görseller

`src/components` ekranlar ve ortak UI; `src/lib/model.ts`, `operations.ts`, `war-actions.ts`, `reports.ts` domain; `src/lib/server` oturum/depo/Discord/PNG; `src/app/api` doğrulanan endpoint’ler; `tests` domain, depo, PNG, HTTP ve tarayıcı kontrolleri.

Wallpaper, portre ve sınıf SVG’leri mevcut depodan alınmıştır. Savaş haritası eski `/savas-haritasi` ekranının oyun karolarını, dünya koordinat dönüşümünü, mevzi ve kale verilerini kullanır. Önceki Edania noktaları ayrı görünümde korunur. Black Desert görselleri © Pearl Abyss; depoda bulunmaları yeniden dağıtım lisansı vermez. Yayın öncesi kullanım hakları ve gizlilik sayfasındaki veri sorumlusu bilgileri tamamlanmalıdır.

Bağımlılıklar mevcut projenin sürümleriyle uyumlu tutuldu. Son kilit dosyası kontrolünde npm audit 8 uyarı bildirdi (2 orta, 4 yüksek, 2 kritik). Üretime yayınlamadan önce sürüm yükseltmesi/uyumluluk kontrolü gerekir. Bu çalışma canlı siteye deploy edilmedi.


## Roles, profiles and combat reports (2026-12-04)

`src/lib/permissions.ts` defines seven independent guild permissions. Only the owner can create, delete or assign roles (`role-actions.ts`, `/roles`). Every live command checks permissions server-side; guild roles never grant platform administration. Standard members can edit their own profile and RSVP, but cannot create wars or manage parties. Discord mapping uses verified bot member roles, never client-supplied role claims.

Reports accept the original six-column CSV and optional combat metrics; missing values remain unknown, explicit zero remains zero. Character snapshots and verified selection snapshots preserve history. Readiness excludes missing selection/report data from no-show calculations, and DPS requires measured combat seconds. Player profiles are visible only inside owned or accepted allied guilds; allied private wars remain private.

The default scope is alliance when available. Class banners use local original 1920px images for wide panels, and smaller WebP assets for cards. `scripts/prepare-class-banners.ts` refreshes the existing Pearl Abyss class assets. Source artwork remains copyright Pearl Abyss.

These additions extend the new SQLite workspace JSON with optional fields and require no destructive migration. Existing records use fallbacks. The original application's Prisma database is unchanged.


## Original war map

`/map` and `/savas-haritasi` use the original game's world tile pyramid and the old node/castle registry. Tile requests go through `/karo/world/{z}/{x}/{y}.webp`, with validated numeric coordinates and a one-day cache. Local preview reads the existing tile server at `https://aetheri.online`; set `NODEBASE_MAP_TILE_ORIGIN` to a separate tile host when required. On production servers already serving `/karo` through nginx, preserve that static location. Do not route an origin back into this Next handler; self-proxy requests are rejected.

World markers carry `space: "world"`; old records without this field remain Edania points. The legacy toggle appears when such points exist. No destructive migration or coordinate reinterpretation is performed. Permissions remain `map.manage` for writing; approved allies stay read-only.


## Zeta update (2026-12-04)

The visible brand and demo primary guild are Zeta. The supplied original logo is preserved at `public/brand/zeta.png` and used in navigation, login, onboarding and browser icons. Internal environment variables, SQLite paths, cookies, demo codes and localStorage keys retain their previous names for compatibility.

Login reads all supported image files from `public/wallpapers` through `/api/wallpapers`, starts on a random image and crossfades every 10 seconds. Reduced-motion users get a static image. The four available source wallpapers are 1600x900; extra Next image compression was removed, but missing source detail is not fabricated. Add original high-resolution assets to that folder and restart the production process when adding files.

Reports are now independent: last-five totals or a single battle, with full-cover original class banners for the top three. The duplicate rankings navigation was removed; `/rankings` redirects to `/reports`. Roster inspection expands directly under a player card, with class artwork and drag/drop between parties and the pool. Keyboard/mobile assignment buttons remain inside the expanded panel.

Discord setup, preserved commands, alliance routing and optional voice service are documented in `docs/DISCORD-SETUP.md`. No production Discord message was sent during development.
