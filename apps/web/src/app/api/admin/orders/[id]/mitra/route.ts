import { NextResponse } from 'next/server';
import { assignMitraAction, fetchAvailableMitrasAction } from '@/app/admin/pesanan/actions';

export async function GET() {
  const result = await fetchAvailableMitrasAction();
  if (!result.success) {
    return NextResponse.json(result, { status: result.error === 'Unauthorized' ? 403 : 401 });
  }
  return NextResponse.json(result);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: { mitraId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Body JSON tidak valid.' }, { status: 400 });
  }
  if (typeof body.mitraId !== 'string' || !body.mitraId) {
    return NextResponse.json({ success: false, error: 'Mitra tidak valid.' }, { status: 400 });
  }

  const result = await assignMitraAction(id, body.mitraId);
  if (!result.success) {
    return NextResponse.json(result, { status: result.error === 'Unauthorized' ? 403 : 400 });
  }
  return NextResponse.json(result);
}
