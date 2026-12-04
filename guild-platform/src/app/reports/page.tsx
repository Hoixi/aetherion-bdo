import { Suspense } from "react";
import { ReportsBoard } from "../../components/reports-board";
export default function Page() {
  return (
    <Suspense fallback={<p>Raporlar...</p>}>
      <ReportsBoard />
    </Suspense>
  );
}
