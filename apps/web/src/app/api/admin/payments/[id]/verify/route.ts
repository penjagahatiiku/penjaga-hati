import { NextResponse } from 'next/server';
import { verifyPaymentAction } from '@/app/admin/verifikasi/actions';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await verifyPaymentAction(id);
  if (!result.success) {
    const status = result.error === 'Unauthorized' ? 403 : result.error === 'Silakan login kembali.' ? 401 : 400;
    return NextResponse.json(result, { status });
  }
  return NextResponse.json(result);
}
