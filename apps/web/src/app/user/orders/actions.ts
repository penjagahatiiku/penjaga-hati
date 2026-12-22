'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'

/**
 * Get all orders for current user with pagination
 */
export async function getUserOrdersAction(
  limit: number = 10,
  offset: number = 0,
  statusFilter?: string
) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, data: null, error: 'Silakan login kembali.' }
    }

    const adminClient = createAdminClient()

    let query = adminClient
      .from('orders')
      .select(
        `
        id,
        order_number,
        patient_name,
        patient_age,
        status,
        created_at,
        hospitals:hospital_id (id, name),
        service_packages:package_id (id, name, duration_hours),
        mitras:mitra_id (id, users:user_id (full_name, phone)),
        payments (id, status, amount)
      `,
        { count: 'exact' }
      )
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    // Apply status filter if provided
    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter)
    }

    const { data: orders, error, count } = await query.range(offset, offset + limit - 1)

    if (error) throw error

    return {
      success: true,
      data: {
        orders: orders || [],
        total: count || 0,
        limit,
        offset
      }
    }
  } catch (err) {
    console.error('Get User Orders Error:', err)
    return { success: false, data: null, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Get detailed information about a single order
 */
export async function getOrderDetailAction(orderId: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, data: null, error: 'Silakan login kembali.' }
    }

    const adminClient = createAdminClient()

    // Fetch order with full details
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select(`
        id,
        order_number,
        patient_name,
        patient_age,
        patient_condition,
        status,
        created_at,
        hospitals:hospital_id (id, name, address, city),
        service_packages:package_id (id, name, description, duration_hours, base_price),
        mitras:mitra_id (
          id,
          average_rating,
          users:user_id (id, full_name, phone)
        ),
        payments (
          id,
          status,
          amount,
          proof_of_transfer_url,
          created_at,
          verified_at
        )
      `)
      .eq('id', orderId)
      .eq('user_id', user.id)
      .single()

    if (orderError || !order) {
      return { success: false, data: null, error: 'Pesanan tidak ditemukan.' }
    }

    // Fetch timeline
    const { data: timeline } = await adminClient
      .from('order_timeline')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true })

    return {
      success: true,
      data: {
        ...order,
        timeline: timeline || []
      }
    }
  } catch (err) {
    console.error('Get Order Detail Error:', err)
    return { success: false, data: null, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Cancel an order before mitra accepts
 * User can only cancel if order status is 'pending_payment', 'waiting_mitra', or 'accepted'
 */
export async function cancelOrderAction(orderId: string, reason: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    if (!reason || reason.trim().length === 0) {
      return { success: false, error: 'Alasan pembatalan tidak boleh kosong.' }
    }

    const adminClient = createAdminClient()

    // Get order to verify ownership and status
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, user_id, status, start_datetime, package_id, payments (amount, status)')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.user_id !== user.id) {
      return { success: false, error: 'Anda tidak berhak membatalkan pesanan ini.' }
    }

    // Check if cancellation is allowed for this status
    const cancellableStatuses = ['pending_payment', 'waiting_mitra', 'accepted']
    if (!cancellableStatuses.includes(order.status)) {
      return {
        success: false,
        error: `Pesanan dengan status '${order.status}' tidak dapat dibatalkan.`
      }
    }

    // Calculate refund amount
    const paymentData = order.payments
    const payment = paymentData ? (Array.isArray(paymentData) ? paymentData[0] : paymentData) : null
    let refundAmount = 0
    if (payment && payment.status === 'verified') {
      // Get refund percentage from settings
      const { data: settings } = await adminClient
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'cancellation_refund_percentage')
        .single()

      const refundPercentage = settings?.setting_value ? parseInt(settings.setting_value) : 100
      refundAmount = (Number(payment.amount) * refundPercentage) / 100

      // Kompensasi jam pertama (ADR-0001): batal <24 jam sebelum jadwal
      // mulai dikurangi harga 1 jam paket, tidak boleh di bawah 0.
      const startMs = order.start_datetime ? new Date(order.start_datetime).getTime() : NaN
      if (Number.isFinite(startMs) && startMs - Date.now() < 24 * 60 * 60 * 1000 && order.package_id) {
        const { data: pkg } = await adminClient
          .from('service_packages')
          .select('price_per_unit')
          .eq('id', order.package_id)
          .maybeSingle()
        const firstHour = Number(pkg?.price_per_unit ?? 0)
        if (firstHour > 0) refundAmount = Math.max(0, refundAmount - firstHour)
      }
    }

    // CAS dulu: hanya status yang masih bisa dibatalkan yang boleh berubah.
    // Tanpa ini, cancel konkuren dengan completion bisa membalikkan order
    // selesai menjadi cancelled + cancellation yatim.
    const { data: cancelledRows, error: updateError } = await adminClient
      .from('orders')
      .update({
        status: 'cancelled'
      })
      .eq('id', orderId)
      .in('status', cancellableStatuses)
      .select('id')

    if (updateError) throw updateError
    if (!cancelledRows?.length) {
      return { success: false, error: 'Status pesanan sudah berubah, tidak dapat dibatalkan.' }
    }

    // Catat pembatalan (upsert: cancel ganda tidak membuat baris ganda).
    const { error: cancelError } = await adminClient
      .from('order_cancellations')
      .upsert({
        order_id: orderId,
        cancelled_by: 'user',
        reason: reason.trim(),
        refund_status: refundAmount > 0 ? 'pending' : 'processed',
        refund_amount: refundAmount
      }, { onConflict: 'order_id' })

    if (cancelError) throw cancelError

    // Add timeline entry
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'cancelled',
      status_before: order.status,
      status_after: 'cancelled',
      details: { cancellation_reason: reason },
      triggered_by: 'user',
      created_by: user.id
    })

    revalidatePath('/user/dashboard')
    revalidatePath(`/user/orders/${orderId}`)

    return {
      success: true,
      data: {
        refund_amount: refundAmount,
        message: refundAmount > 0
          ? `Pesanan dibatalkan. Refund Rp ${refundAmount.toLocaleString('id-ID')} akan diproses dalam 3-5 hari kerja.`
          : 'Pesanan dibatalkan.'
      }
    }
  } catch (err) {
    console.error('Cancel Order Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal membatalkan pesanan.' }
  }
}

/**
 * Reschedule: user ubah start_datetime pesanan yang belum berjalan.
 * Hanya pending_payment/waiting_mitra/accepted, waktu baru wajib di masa depan.
 */
export async function rescheduleOrderAction(orderId: string, newStartIso: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) return { success: false, error: 'Silakan login kembali.' }

    const when = new Date(newStartIso)
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
      return { success: false, error: 'Jadwal baru harus di masa depan.' }
    }

    const adminClient = createAdminClient()
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, user_id, status, start_datetime')
      .eq('id', orderId)
      .single()
    if (orderError || !order) return { success: false, error: 'Pesanan tidak ditemukan.' }
    if (order.user_id !== user.id) return { success: false, error: 'Anda tidak berhak mengubah pesanan ini.' }
    if (!['pending_payment', 'waiting_mitra', 'accepted'].includes(order.status)) {
      return { success: false, error: `Pesanan dengan status '${order.status}' tidak dapat dijadwal ulang.` }
    }

    const { data: updated, error } = await adminClient
      .from('orders')
      .update({ start_datetime: when.toISOString() })
      .eq('id', orderId)
      .eq('user_id', user.id)
      .in('status', ['pending_payment', 'waiting_mitra', 'accepted'])
      .select('id')
    if (error) throw error
    if (!updated?.length) return { success: false, error: 'Pesanan tidak dapat dijadwal ulang saat ini.' }

    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'rescheduled',
      status_before: order.status,
      status_after: order.status,
      details: { start_before: order.start_datetime, start_after: when.toISOString() },
      triggered_by: 'user',
      created_by: user.id,
    })

    revalidatePath('/user/dashboard')
    revalidatePath(`/user/orders/${orderId}`)
    return { success: true, data: { start_datetime: when.toISOString() } }
  } catch {
    return { success: false, error: 'Gagal menjadwal ulang pesanan.' }
  }
}

/**
 * Request refund for completed order
 */
export async function requestRefundAction(orderId: string, reason: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    if (!reason || reason.trim().length === 0) {
      return { success: false, error: 'Alasan refund tidak boleh kosong.' }
    }

    const adminClient = createAdminClient()

    // Get order to verify ownership and status
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, user_id, status, start_datetime, package_id, payments (amount, status)')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.user_id !== user.id) {
      return { success: false, error: 'Anda tidak berhak mengajukan refund untuk pesanan ini.' }
    }

    // Only allow refund for completed orders
    if (order.status !== 'completed') {
      return {
        success: false,
        error: `Refund hanya dapat diajukan untuk pesanan yang sudah selesai.`
      }
    }

    // Check if already refunded
    const { data: existingCancellation } = await adminClient
      .from('order_cancellations')
      .select('id')
      .eq('order_id', orderId)
      .single()

    if (existingCancellation) {
      return {
        success: false,
        error: 'Refund untuk pesanan ini sudah diajukan sebelumnya.'
      }
    }

    // Get refund amount (should be full for post-completion refunds, but limited by policy)
    const paymentData = order.payments
    const payment = paymentData ? (Array.isArray(paymentData) ? paymentData[0] : paymentData) : null
    // Hanya pembayaran yang benar-benar masuk yang boleh di-refund.
    if (payment?.status !== 'verified') {
      return { success: false, error: 'Pembayaran pesanan ini belum terverifikasi, refund tidak dapat diajukan.' }
    }
    const refundAmount = Number(payment?.amount) || 0

    // Create refund request record
    const { error: refundError } = await adminClient
      .from('order_cancellations')
      .insert({
        order_id: orderId,
        cancelled_by: 'user',
        reason: reason.trim(),
        refund_status: 'pending',
        refund_amount: refundAmount
      })

    if (refundError) throw refundError

    // Add timeline entry
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'cancelled',
      status_before: 'completed',
      status_after: 'refund_requested',
      details: { refund_reason: reason },
      triggered_by: 'user',
      created_by: user.id
    })

    revalidatePath('/user/dashboard')
    revalidatePath(`/user/orders/${orderId}`)

    return {
      success: true,
      data: {
        refund_amount: refundAmount,
        message: `Permintaan refund sebesar Rp ${refundAmount.toLocaleString('id-ID')} telah dikirim ke admin. Kami akan memproses dalam 3-5 hari kerja.`
      }
    }
  } catch (err) {
    console.error('Request Refund Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengajukan refund.' }
  }
}

/**
 * Get refund/cancellation status
 */
export async function getRefundStatusAction(orderId: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, data: null, error: 'Silakan login kembali.' }
    }

    const adminClient = createAdminClient()

    // Check if user owns this order
    const { data: order } = await adminClient
      .from('orders')
      .select('user_id')
      .eq('id', orderId)
      .single()

    if (!order || order.user_id !== user.id) {
      return { success: false, data: null, error: 'Pesanan tidak ditemukan.' }
    }

    // Get cancellation record if exists
    const { data: cancellation, error } = await adminClient
      .from('order_cancellations')
      .select('*')
      .eq('order_id', orderId)
      .single()

    if (error?.code === 'PGRST116') {
      // No cancellation record found
      return {
        success: true,
        data: { status: 'none' }
      }
    }

    if (error) throw error

    return {
      success: true,
      data: {
        status: cancellation.refund_status,
        amount: cancellation.refund_amount,
        reason: cancellation.reason,
        cancelled_at: cancellation.cancelled_at,
        processed_at: cancellation.refund_processed_at
      }
    }
  } catch (err) {
    console.error('Get Refund Status Error:', err)
    return { success: false, data: null, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Get order statistics for user
 */
export async function getUserOrderStatsAction() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, data: null, error: 'Silakan login kembali.' }
    }

    const adminClient = createAdminClient()

    const { data: orders, error } = await adminClient
      .from('orders')
      .select('id, status')
      .eq('user_id', user.id)

    if (error) throw error

    const stats = {
      total_orders: orders?.length || 0,
      completed: orders?.filter(o => o.status === 'completed').length || 0,
      in_progress: orders?.filter(o => o.status === 'in_progress').length || 0,
      pending: orders?.filter(o => ['pending_payment', 'waiting_mitra', 'accepted'].includes(o.status)).length || 0,
      cancelled: orders?.filter(o => o.status === 'cancelled').length || 0
    }

    return { success: true, data: stats }
  } catch (err) {
    console.error('Get User Order Stats Error:', err)
    return { success: false, data: null, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Confirm completion of an order by user
 */
export async function confirmOrderCompletionAction(orderId: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    const adminClient = createAdminClient()

    // 1. Get the order and check permission / status
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, user_id, status, mitra_id')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.user_id !== user.id) {
      return { success: false, error: 'Anda tidak berhak menyelesaikan pesanan ini.' }
    }

    if (order.status !== 'service_done') {
      return { success: false, error: 'Pesanan belum dapat dikonfirmasi selesai.' }
    }

    // 2. Update status to 'completed' via atomic RPC
    const { error: updateError } = await adminClient.rpc('complete_order_transaction', {
      p_order_id: orderId
    });

    if (updateError) throw updateError

    // total_orders_completed di-increment atomik di dalam RPC complete_order_transaction.

    // 4. Record the timeline event
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'completed',
      status_before: 'service_done',
      status_after: 'completed',
      details: { confirmation_by: 'user' },
      triggered_by: 'user',
      created_by: user.id
    })

    revalidatePath('/user/dashboard')
    revalidatePath(`/user/orders/${orderId}`)
    revalidatePath('/admin/pesanan')
    revalidatePath(`/admin/pesanan/${orderId}`)

    return { success: true }
  } catch (err) {
    console.error('Confirm Order Completion Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengonfirmasi penyelesaian pesanan.' }
  }
}

