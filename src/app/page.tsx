import { HomeClient } from '@/components/HomeClient';
import { listPublicBoards } from '@/lib/boards';
import type { PublicBoardSummary } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialBoards: PublicBoardSummary[] = [];
  try {
    initialBoards = await listPublicBoards();
  } catch (error) {
    console.error('Error al cargar murales públicos en HomePage:', error);
  }

  return <HomeClient initialBoards={initialBoards} />;
}
