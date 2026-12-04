import { Suspense } from "react";
import { SharePage } from "../../components/share-page";
export default function Page() {
  return (
    <Suspense fallback={<p>Önizleme hazırlanıyor…</p>}>
      <SharePage />
    </Suspense>
  );
}
