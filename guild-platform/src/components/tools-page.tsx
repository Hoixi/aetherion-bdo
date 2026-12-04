import Link from "next/link";
import {
  Swords,
  CalendarDays,
  Map,
  Users,
  Shield,
  Network,
  Image as ImageIcon,
  ScrollText,
} from "lucide-react";
const tools = [
  {
    name: "Savaş ve kadro",
    path: "/wars",
    description: "Katılım, görev grupları ve karakter seçimleri.",
    icon: Swords,
  },
  {
    name: "Savaş takvimi",
    path: "/calendar",
    description: "Guild ve ittifak operasyonlarını aynı takvimde gör.",
    icon: CalendarDays,
  },
  {
    name: "Taktik haritası",
    path: "/map",
    description: "Eski Edania haritasında noktalar ve rota.",
    icon: Map,
  },
  {
    name: "Hasar raporları",
    path: "/reports",
    description: "Savaş sonuçlarını doğrula ve aktar.",
    icon: ScrollText,
  },
  {
    name: "Karakterler",
    path: "/members",
    description: "Ana/alternatif karakterler, AP ve DP.",
    icon: Users,
  },
  {
    name: "Guild ve ittifak",
    path: "/settings",
    description: "Guild bilgileri, üye aktarımı ve veri yönetimi.",
    icon: Shield,
  },
  {
    name: "Discord bağlantısı",
    path: "/integrations",
    description: "Guild’e özel kanal ve davet ayarları.",
    icon: Network,
  },
  {
    name: "Paylaşım görselleri",
    path: "/share",
    description: "Bulanık wallpaper ile sıralama ve parti PNG’leri.",
    icon: ImageIcon,
  },
];
export function ToolsPage() {
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">OPERASYON ARAÇLARI</div>
          <h1>İhtiyacın olanlar, aynı yerde.</h1>
          <p>
            Savaş hazırlığı, oyuncular ve guild yönetimi için sade bir merkez.
          </p>
        </div>
      </div>
      <div className="tool-catalog">
        {tools.map(({ name, path, description, icon: Icon }) => (
          <Link className="tool-card" href={path} key={path}>
            <span className="tool-icon">
              <Icon size={21} />
            </span>
            <span>
              <strong>{name}</strong>
              <small>{description}</small>
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
