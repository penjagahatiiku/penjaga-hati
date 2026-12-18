import { NextResponse } from 'next/server';
import { rejectPaymentAction } from '@/app/admin/verifikasi/actions';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  let body: { rejectionReason?: unknown; refundUser?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Body JSON tidak valid.' }, { status: 400 });
  }

  const result = await rejectPaymentAction(
    id,
    typeof body.rejectionReason === 'string' ? body.rejectionReason : '',
    body.refundUser === true
  );
  if (!result.success) {
    const status = result.error === 'Unauthorized' ? 403 : result.error === 'Silakan login kembali.' ? 401 : 400;
    return NextResponse.json(result, { status });
  }
  return NextResponse.json(result);
}
