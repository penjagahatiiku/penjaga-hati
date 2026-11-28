import { NextResponse } from 'next/server';
import { markOrderAsViewedAction } from '@/app/admin/pesanan/actions';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await markOrderAsViewedAction(id);
  if (!result.success) {
    return NextResponse.json(result, { status: result.error === 'Unauthorized' ? 403 : 400 });
  }
  return NextResponse.json(result);
}
