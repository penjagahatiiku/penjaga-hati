import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/admin';
import { checkAndAutoCompleteOrders } from '@/app/admin/pesanan/actions';

export async function GET(request: Request) {
  try {
    // Fail-closed: CRON_SECRET wajib ada, kalau tidak endpoint ditolak.
    const cronSecret = process.env.CRON_SECRET
    if (!cronSecret) {
      console.error('CRON_SECRET is not set; refusing to run cron endpoint.')
      return new NextResponse('Server misconfigured', { status: 500 });
    }

    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const adminClient = createAdminClient();
    await checkAndAutoCompleteOrders(adminClient);

    return NextResponse.json({ success: true, message: 'Auto-complete executed successfully' });
  } catch (error: any) {
    console.error('Cron auto-complete error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
