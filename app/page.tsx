import CityApp from '@/components/CityApp';
import { requireSession } from '@/lib/session';
import { loadGame } from '@/lib/sync';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<{ oura?: string }> }) {
  await requireSession();
  const { oura } = await searchParams;
  return <CityApp initial={await loadGame()} notice={oura === 'ok' ? 'Oura connecté' : oura === 'refus' ? 'Connexion Oura annulée' : null} />;
}
