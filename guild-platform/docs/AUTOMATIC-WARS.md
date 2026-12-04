# Otomatik savaşlar — cron-job.org

Guild ve ittifak ayarları → **Otomatik savaşlar** bölümünde plan ekleyin. Başlık, günler, Türkiye saati, tür, tier, kapasite, ittifak görünürlüğü ve kaç saat önce açılacağını seçip kaydedin. Planları yalnızca savaş yönetimi yetkisi olanlar değiştirebilir. Yerel demo planları tarayıcıya kaydeder; gerçek tetikleme canlı sunucuda çalışır.

## cron-job.org kurulumu

1. Canlı sitede **Tetikleme anahtarı oluştur** düğmesine basın. Anahtar yalnızca bir kez görünür; kaybolursa yenisini üretin.
2. [cron-job.org panelinde](https://console.cron-job.org/dashboard) yeni iş açın.
3. URL: sitede gösterilen guild'e özel `https://zetabot.com/api/cron/wars?guild=...` adresini aynen kopyalayın.
4. Zamanlama: **her 15 dakika**. Savaşın gün/saat seçimi cron panelinde değil sitedeki planlarda yapılır.
5. Gelişmiş istek ayarlarında HTTP yöntemi **POST**, başlık adı **Authorization**, değeri siteden kopyaladığınız **Bearer …** olsun. İstek gövdesi boş kalabilir. Anahtarı URL'ye eklemeyin.
6. Test çalıştırın. Başarı cevabı: `{"ok":true,"created":0,"checkedAt":"..."}`. Henüz zamanı gelmediyse `created:0` normaldir. Ayarlar sayfasını yenilediğinizde son başarılı kontrol zamanı görünür.

Her guild kendi anahtarı ve planları için ayrı cron işi kullanır. Anahtar yenilenirse cron panelindeki başlık da güncellenmelidir. Güncel cron-job.org yardımında URL, istek başlıkları ve gövde kullanımı açıklanır: [Resmî yardım](https://docs.cron-job.org/creating-cron-jobs.html).

## Davranış

- Saat dilimi **Europe/Istanbul (UTC+3)**. Sunucunun saat dilimi sonucu değiştirmez.
- Örneğin cuma 21:00, 24 saat önce: perşembe 21:00'den sonraki ilk tetiklemede açılır. Kontrol gecikirse savaş başlamadan önceki sonraki başarılı kontrolde oluşturulur. Başlangıcı geçmiş savaşlar oluşturulmaz.
- Aynı plan/tarih, tekrar veya eşzamanlı isteklerde bir kez işlenir. Savaş sonradan silinse de aynı plan için yeniden oluşturulmaz. Aynı başlık/tür/saatte elle açılmış kendi guild savaşınız da çoğaltılmaz.
- Planı kaydeden kişinin güncel savaş yönetimi yetkisi her tetiklemede kontrol edilir. Yetki kalkarsa yetkili bir kişi planları tekrar kaydetmelidir. Geçersiz anahtar **401**, yetki kaybı **403** döner.
- İttifak savaşı için guild'in güncel bir ittifakı olmalıdır. İttifaktan ayrıldıktan sonra planın ortak savaş seçimini kapatın.
- Oluşturma, tekrar kaydı ve varsa Discord bildirim kuyruğu aynı veritabanı işlemiyle kaydedilir. Discord bildirimleri mevcut guild/ittifak hedef ayarlarını kullanır.
- Yeni `war_automation` ve `war_schedule_runs` tabloları mevcut kayıtlar korunarak oluşturulur. PostgreSQL ve yerel SQLite desteklenir; taşıma betiği bu tabloları da korur.

Bu hazırlık cron-job.org hesabınızda otomatik iş oluşturmaz. Canlı site erişilebilir olduktan sonra yukarıdaki tek iş eklenmelidir. Gerçek Discord gönderimi birlikte kontrol edilecek.
