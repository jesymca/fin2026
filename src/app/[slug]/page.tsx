import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Sparkles } from 'lucide-react';
import { AuthorFooter } from '@/components/AuthorFooter';
import { BoardPublicClient } from '@/components/BoardPublicClient';
import { FestiveBackdrop } from '@/components/FestiveBackdrop';
import { getBoardDetail } from '@/lib/boards';

export const dynamic = 'force-dynamic';

interface BoardPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: BoardPageProps): Promise<Metadata> {
  const { slug } = await params;
  const board = await getBoardDetail(slug);

  if (!board) {
    return {
      title: 'Mural no encontrado o expirado',
      description:
        'Esta cápsula de Tarjetas de Fin de Año ya expiró o el enlace no es válido.',
    };
  }

  const cardsLabel =
    board.cardCount === 1
      ? '1 tarjeta recibida'
      : `${board.cardCount} tarjetas recibidas`;

  const description = board.isUnlocked
    ? `${cardsLabel}. Déjale un mensaje de Fin de Año a ${board.title}. Las tarjetas son privadas solo para su propietario.`
    : `${cardsLabel}. Déjale un mensaje de Fin de Año a ${board.title}. Solo podrá leerlos el 31 de diciembre al sonar el cañonazo.`;

  return {
    title: `Déjale un mensaje a ${board.title}`,
    description,
    openGraph: {
      title: `Déjale un mensaje de Fin de Año a ${board.title}`,
      description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `Déjale un mensaje de Fin de Año a ${board.title}`,
      description,
    },
  };
}

export default async function BoardPage({ params }: BoardPageProps) {
  const { slug } = await params;
  const board = await getBoardDetail(slug);

  if (!board) {
    return (
      <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#080c17] text-amber-50">
        <FestiveBackdrop theme="gold-night" />

        <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
          <div className="w-full rounded-3xl border border-amber-300/25 bg-[#0d1426]/85 p-6 shadow-2xl backdrop-blur-md sm:p-9">
            <Sparkles
              className="mx-auto h-9 w-9 text-amber-300"
              aria-hidden="true"
            />
            <h1 className="font-display mt-4 text-2xl font-semibold text-amber-50 sm:text-3xl">
              Este mural no existe o ya expiró
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-amber-100/75">
              Las cápsulas de Fin de Año se limpian automáticamente 30 días después
              de su fecha de apertura, o quizá el enlace tiene un error.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Crear un nuevo mural</span>
              </Link>
              <Link
                href="/abrir"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Abrir mi mural</span>
              </Link>
            </div>
          </div>
        </main>

        <AuthorFooter theme="gold-night" />
      </div>
    );
  }

  return <BoardPublicClient initialBoard={board} />;
}
