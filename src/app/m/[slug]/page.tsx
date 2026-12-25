import { redirect } from 'next/navigation';

interface LegacyBoardRedirectProps {
  params: Promise<{ slug: string }>;
}

export default async function LegacyBoardRedirectPage({
  params,
}: LegacyBoardRedirectProps) {
  const { slug } = await params;
  redirect(`/${encodeURIComponent(slug)}`);
}
