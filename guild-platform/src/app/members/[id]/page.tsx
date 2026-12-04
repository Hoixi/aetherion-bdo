import { PlayerProfile } from "../../../components/player-profile";
export default function Page({ params }: { params: { id: string } }) {
  return <PlayerProfile playerId={params.id} />;
}
