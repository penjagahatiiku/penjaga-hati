import { NextResponse } from 'next/server';
import { fetchAdminOrderDetailAction } from '@/app/admin/pesanan/actions';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await fetchAdminOrderDetailAction(id);
  if (!result.success) {
    return NextResponse.json(result, { status: result.error === 'Unauthorized' ? 403 : 404 });
  }
  return NextResponse.json(result);
}
