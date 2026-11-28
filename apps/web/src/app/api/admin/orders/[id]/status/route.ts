import { NextResponse } from 'next/server';
import { updateOrderStatusAction } from '@/app/admin/pesanan/actions';

const ALLOWED_STATUSES = ['completed', 'cancelled'];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: { status?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Body JSON tidak valid.' }, { status: 400 });
  }
  if (typeof body.status !== 'string' || !ALLOWED_STATUSES.includes(body.status)) {
    return NextResponse.json({ success: false, error: 'Status tidak valid.' }, { status: 400 });
  }

  const result = await updateOrderStatusAction(id, body.status);
  if (!result.success) {
    return NextResponse.json(result, { status: result.error === 'Unauthorized' ? 403 : 400 });
  }
  return NextResponse.json(result);
}
