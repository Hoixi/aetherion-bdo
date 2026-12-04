# Nodebase tasarım sistemi

Kaynak: kullanıcının yüklediği `ui-ux-pro-max-skill` 2.15.0 ana kılavuzu, pro-rules ve quick-reference. `gaming guild dashboard dark` ve `multi tenant management dashboard` aramaları yapıldı. İlk sonuçtaki 3D showcase, mor palet ve ikinci sonuçtaki eğitim/teal/serif önerileri bu ürünle uyuşmadığı için kullanılmadı. Kabul edilen temel: kompakt flat dashboard, belirgin hiyerarşi ve erişilebilir etkileşimler.

## Kimlik

Kullanıcının seçtiği Karargâh yaklaşımı: eski sürümdeki üst menü, koyu zemin ve amber vurgular. Guild’e özel marka yerine NODEBASE geçici platform adı; guild ve ittifak adları içerikte görünür. Neon, emoji ve dekoratif grafik kalabalığı yok. Gerçek eski BDO görselleri, Edania karoları ve sınıf SVG’leri kullanılır.

## Token ve düzen

- Koyu zemin #101216, yüzey #181b21, ikinci yüzey #20242b, kenar #2c3038.
- Ana metin #eeeef0, ikincil #a1a5af, vurgu #dfb56f. Açık temada ayrı kontrastlı tokenlar.
- Sistem sans font; dış font isteği yok. Başlık 28–36, genel metin 15, form 12–15, küçük metadata 10–12px. Küçük metadata ana eylemin yerine kullanılmaz.
- 8px çevresinde boşluk ritmi, 7–12px radius, 1px ince sınırlar.
- Üst navigasyon + guild bağlam çubuğu. Masaüstü ~1320px içerik; mobilde tek sütun. Geniş tablolar kendi içinde kayar.
- Guild’im / müttefik / ittifak ayrımı seçili durum ve metinle belirtilir; yalnızca renge bağlı değildir.

## Etkileşim kuralları

Lucide’den statik isimli import ve kontrollü 21 ikon registry. İkon identifier veride string; geçersiz tanım için güvenli fallback. Parti rengi düşük opaklıklı ikon yüzeyine uygulanır; metin ana tema renginde kalır.

Native button, select, checkbox, details ve dialog tercih edilir. Formlar görünür label, hatalar alert, bildirimler live region içerir. Dialog açılışta odak alır, Escape ile kapanır ve odağı açan elemana döndürür. Menü details Escape destekler. Tüm etkileşimlerde görünür focus ring; dokunmatik cihazda 44px hedefler. Reduced-motion tercihi animasyonları kapatır.

Örnek veriler ve yerel kayıt sınırı sürekli görünen demo şeridinde açıklanır. Gerçek olmayan online sayacı, sahte API veya çalışıyormuş gibi görünen Discord gönderme düğmesi yok.

## Bileşen sınırları

Shell ve modal tek yerde, PartyIcon ortak UI’da; domain komutları React’ten bağımsız. Leaflet dinamik yüklenir. Yeni component framework’ü, animasyon paketi veya tüm ikon kütüphanesini dinamik tarayan import eklenmez.
