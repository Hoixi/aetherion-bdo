import Link from "next/link";
export default function Privacy() {
  return (
    <article className="legal-page">
      <Link href="/login" className="back-link">
        ← Girişe dön
      </Link>
      <h1>Gizlilik ve veri kullanımı</h1>
      <p>
        Zeta Discord kimliğini oturum açmak için kullanır. Şifrene erişmez.
        Guild üyelikleri ve yetkiler platform içinde ayrıca doğrulanır.
      </p>
      <h2>Kaydedilen bilgiler</h2>
      <p>
        Discord kimliği, guild üyelikleri, oyuncu/karakter kayıtları,
        oluşturduğun savaşlar ve paylaştığın içerikler. Discord Bot Token ve
        Client Secret tarayıcıya gönderilmez.
      </p>
      <h2>Örnek çalışma alanı</h2>
      <p>
        Demo verileri yalnızca bu tarayıcıda saklanır. Ayarlar → Veri yönetimi
        üzerinden dışa aktarabilir veya sıfırlayabilirsin.
      </p>
      <h2>Canlı çalışma alanı</h2>
      <p>
        Veriler platform sunucusunda saklanır. Guild sahibi aktarım isteğini
        yönetir. İttifak paylaşımları ortak savaş ve ilgili kadroyla sınırlıdır.
        Hesap/veri silme talepleri için platform yöneticisine başvur. Yayın
        öncesinde veri sorumlusunun iletişim ve saklama politikası burada
        tamamlanmalıdır.
      </p>
    </article>
  );
}
