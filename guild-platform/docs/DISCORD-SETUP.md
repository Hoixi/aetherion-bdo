# Zeta Discord kurulumu

Giriş yalnızca Discord hesabıyla yapılır. Site üyeliği ve guild yetkileri ayrıca doğrulanır. Discord Administrator rolü kendiliğinden site yöneticiliği vermez.

## Gerekenler

- Application ID → DISCORD_CLIENT_ID; Public Key → DISCORD_PUBLIC_KEY.
- OAuth2 Client Secret → DISCORD_CLIENT_SECRET; Bot Token → DISCORD_BOT_TOKEN.
- Yeni ve en az 32 karakter NEXTAUTH_SECRET; yayın adresi NEXTAUTH_URL.
- Discord sunucu, bildirim kanalı ve eşleştirilecek rol ID’leri.

Token, Client Secret ve oturum secret’ını sohbete yazmayın; sunucu ortam ayarlarına ekleyin. ID ve Public Key gizli değildir.

## Developer Portal

1. Uygulamayı Zeta adıyla oluşturun. Diğer guild sahipleri ekleyecekse Public Bot açık olmalı.
2. OAuth2 Redirects: yerelde http://localhost:3100/api/auth/callback/discord; yayında https://zetabot.com/api/auth/callback/discord.
3. Interactions Endpoint URL: https://zetabot.com/api/discord/interactions. Bu adrese Discord dışarıdan erişebilmeli; localhost bu alan için çalışmaz. Public Key ayarlandıktan sonra imzalı PING doğrulanır.
4. Guild Install kapsamları: bot ve applications.commands. Temel izinler: Kanalı Görüntüle, Mesaj Gönder, Bağlantı Yerleştir, Dosya Ekle. Administrator gerekmez.
5. Zamanlanmış etkinlik seçeneği için Etkinlikleri Yönet; ses taşıma için Üyeleri Taşı ve ilgili ses kanalı erişimleri gerekir. Message Content Intent kullanılmaz.
6. Botu guild ve gerekiyorsa ittifak sunucusuna ekleyin. Sitede Yönetim / Discord bağlantısı ekranından sunucu ve kanalı doğrulayıp kaydedin. Kaydeden kişi Discord sunucusunda Sunucuyu Yönet yetkisine sahip olmalı.
7. Aynı ekrandaki Guild sunucusuna komutları kur ve İttifak sunucusuna komutları kur düğmelerini kullanın. Komutlar sunucu bazında kaydedilir.
8. NODEBASE_MODE=live, Node 24.15+ ve ZETA_DATABASE_URL üzerinden PostgreSQL ile başlatın. Coolify'da ayrı PostgreSQL kaynağının dahili bağlantısını kullanın. İç ortam/depo anahtarları eski kurulumla uyumluluk için korunur; görünen isim Zeta’dır.

## İki guild nasıl ittifak kurar?

Her guild ayrı platform koduyla kendi alanını açar ve kendi Discord sunucusunu bağlar. Birinci guild sahibi Discord bağlantısında İttifak daveti oluştur seçeneğinden 7 günlük, tek kullanımlık kod alır. İkinci guild sahibi Guild ve ittifak ayarlarında İttifak kur / davete katıl bölümüne kodu ve ittifak adını girer. Kodu kullanarak ittifakı kuran guild, ortak ad ve Discord ayarının sahibidir.

Kurucu guild sahibi İki guild, tek ittifak kanalı bölümünden ittifak sunucu/kanalını kaydeder. Ortak savaş bildirimleri ve ittifak görselleri bu ayar varsa yalnızca o hedefe gider. Özel guild savaşları kendi kanalında kalır. Ortak kanal yoksa ilgili guild’in kanalı kullanılır. Guild üyelikleri ve yönetim yetkileri birbirine aktarılmaz.

## Eski bot özellikleri

- /profile ve /profil: gerçek PNG profil kartı; /gs, /gs-güncelle.
- /sıralama: GS sıralaması; /hasar ve /dps: resimli son 5 savaş hasar sıralaması.
- /savaş, /savaşlar, /savaş-aç, /katılım, /katılım-liste, /klan.
- Duyuruda Katılıyorum / Katılmıyorum / Not ekle düğmeleri ve not formu.
- Site üzerinden savaş oluşturma, güncelleme, silme ve katılım değişiklikleri kalıcı kuyruğa alınır. Aynı duyuru mesajı güncellenir; silinen savaşın mesajı kaldırılır. İsteğe bağlı Discord zamanlanmış etkinliği de aynı hedef sunucuda oluşturulur/güncellenir/silinir.
- /partiboss, /etkinlikler, /etkinlik-olustur: 3/5 kişilik gruplar, Katıl / Ayrıl / İptal, kapasite kontrolü ve 2 saatlik geçerlilik. Süresi dolan grup mesajları çalışan işçi tarafından kaldırılır.
- Parti PNG paylaşımında isteğe bağlı parti DM’i; duyurularda kanal ve isteğe bağlı üyelere DM paylaşımı. Normal üyelerin gizli parti ekranı açılmaz.
- /gear-eksik: eksik profil/GS listesi ve dm:true ile hatırlatma. Kapalı DM’ler diğer üyelerin işlemini durdurmaz.
- /login: OAuth giriş bağlantısını DM ile gönderir; oturum veya guild üyeliğini atlayan token üretmez.
- /topla: aşağıdaki ayrı ses servisiyle ses kanalı taşıma.
- /yardım: komut listesi. Bir hesap aynı Discord sunucusunda birden fazla platform guild’ine bağlıysa guild seçeneğiyle etiket belirtilir; belirsiz hesap seçilmez.

## İsteğe bağlı ses servisi

ZETA_VOICE_BOT_SECRET için en az 32 karakter yeni secret üretin; uygulama ve servis aynı değeri kullanır. ZETA_VOICE_BOT_URL=http://127.0.0.1:7331 ayarlayın. Ayrı, kalıcı işlem olarak node guild-platform/scripts/voice-bot.mjs çalıştırın. Servis loopback üzerinde dinler, bearer secret doğrular, kanalların aynı sunucuda olduğunu tekrar kontrol eder. Gateway GUILDS ve GUILD_VOICE_STATES intent’lerini kullanır. Ek paket gerekmez. Uygulama konteynerdeyse URL’yi yalnızca özel ağda erişilen servise göre düzenleyin; portu internete açmayın.

## İşletim ve son kontrol

PostgreSQL tabloları ilk kullanımda oluşturulur; yerel testlerde SQLite kullanılabilir. Eski Prisma veritabanına migration yapılmaz. İmzalı interaction isteğine hemen deferred yanıt verilir. Ağ/PNG işleri kalıcı kuyrukta çalışır; yeniden başlatmada bekleyen işler devralınır. Aynı interaction ID tekrar veri oluşturmaz. Worker kalıcı Node sunucusu içindir; kısa ömürlü serverless işlemine taşınmamalıdır.

Gerçek kimlik bilgileri henüz eklenmedi. OAuth dönüşü, komutlar, kanal izinleri, DM, zamanlanmış etkinlik, ses taşıma ve doğru ittifak kanalına tek gönderim kullanıcıyla birlikte kontrol edilecek. Geliştirme testleri gerçek Discord’a mesaj göndermedi.

Kaynaklar: [OAuth2](https://github.com/discord/discord-api-docs/blob/main/developers/topics/oauth2.mdx), [Interactions](https://github.com/discord/discord-api-docs/blob/main/developers/interactions/receiving-and-responding.mdx), [Commands](https://github.com/discord/discord-api-docs/blob/main/developers/interactions/application-commands.mdx).


## Sabit Zeta uygulama bilgileri

Uygulama ID: 1578389138980470794. Yayın origin: https://zetabot.com. Public Key proje örnek ortam dosyalarına eklendi. Yerel önizleme demo modunda kalır; yayın şablonu .env.production.example dosyasındadır. Sunucu, bildirim kanalı, ittifak kanalı ve rol ID’leri ortam dosyasına sabitlenmez; sitedeki guild ayarlarından yönetilir.

Sohbette paylaşılan Bot Token ve Client Secret kullanılmadı veya dosyalara kopyalanmadı. Developer Portal’dan yenilenip yalnızca sunucunun özel ortam ayarına eklenmelidir. Gerçek giriş/komut testleri yeni değerler ve HTTPS yayını hazır olduğunda yapılır.
