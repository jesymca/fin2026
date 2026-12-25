import type { Metadata } from 'next';
import { AdminDashboardClient } from '@/components/AdminDashboardClient';
import { FestiveBackdrop } from '@/components/FestiveBackdrop';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Superadmin · Tarjetas de Fin de Año',
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#080c17] text-amber-50">
      <FestiveBackdrop theme="gold-night" />

      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <AdminDashboardClient />
      </main>
    </div>
  );
}
