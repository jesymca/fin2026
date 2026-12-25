import type { Metadata } from 'next';
import { AuthorFooter } from '@/components/AuthorFooter';
import { FestiveBackdrop } from '@/components/FestiveBackdrop';
import { OwnerPortalClient } from '@/components/OwnerPortalClient';

export const metadata: Metadata = {
  title: 'Abrir mi mural con código privado',
  description:
    'Introduce el identificador de tu mural y tu código privado para leer tarjetas, moderar o exportar capturas PNG.',
};

interface AbrirPageProps {
  searchParams: Promise<{ slug?: string }>;
}

export default async function AbrirPage({ searchParams }: AbrirPageProps) {
  const { slug } = await searchParams;

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#080c17] text-amber-50">
      <FestiveBackdrop theme="gold-night" />

      <main className="relative z-10 mx-auto w-full max-w-5xl flex-1 px-4 pt-8 pb-8 sm:px-6 sm:pt-12">
        <OwnerPortalClient initialSlug={slug ?? ''} />
      </main>

      <AuthorFooter theme="gold-night" />
    </div>
  );
}
