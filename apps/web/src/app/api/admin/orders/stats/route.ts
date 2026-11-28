import { NextResponse } from 'next/server';
import { getAdminSidebarStatsAction } from '@/app/admin/pesanan/actions';

export async function GET() {
  const result = await getAdminSidebarStatsAction();
  if (!result.success) {
    return NextResponse.json(result, { status: result.error === 'Unauthorized' ? 403 : 401 });
  }
  return NextResponse.json(result);
}
