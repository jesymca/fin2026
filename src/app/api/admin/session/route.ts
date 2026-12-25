import { NextRequest, NextResponse } from 'next/server';
import { getAdminConfig, isAdminAuthenticated } from '@/lib/admin-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const config = getAdminConfig();
  if (!config) {
    return NextResponse.json(
      { authenticated: false, configured: false },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const authenticated = isAdminAuthenticated(request);
  if (!authenticated) {
    return NextResponse.json(
      { authenticated: false, configured: true },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    { authenticated: true, username: config.username, configured: true },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
