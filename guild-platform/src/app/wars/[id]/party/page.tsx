import { WarRoster } from "../../../../components/war-pages";
export default function Page({ params }: { params: { id: string } }) {
  return <WarRoster warId={params.id} />;
}
