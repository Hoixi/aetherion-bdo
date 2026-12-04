import { WarDetail } from "../../../components/war-detail";
export default function Page({ params }: { params: { id: string } }) {
  return <WarDetail warId={params.id} />;
}
