import Link from "next/link";
export default function NotFound() {
  return (
    <section className="empty-state">
      <h1>Bu sayfa bulunamadı</h1>
      <p>Guild alanına dönerek devam edebilirsin.</p>
      <Link className="button primary" href="/">
        Komuta merkezine dön
      </Link>
    </section>
  );
}
