import type { SupabaseClient, User } from '@supabase/supabase-js'
import { BookingSchema, type BookingInput } from './schema'
import { buildPriceBreakdown, defaultShiftPattern, validatePackageInput, type PriceBreakdown } from '@/utils/server/pricing'

type AdminClient = SupabaseClient

export type CreateOrderResult =
  | { success: true; orderId: string; orderNumber: string; totalAmount: number; breakdown: PriceBreakdown; segmentCount: number }
  | { success: false; error: string }

/**
 * Inti pembuatan order dipakai web (`submitBookingAction`) dan mobile
 * (`POST /api/mobile/orders`) agar rumus uang tidak pernah bercabang:
 * harga dari paket, komisi snapshot dari setting, guard mitra terverifikasi
 * dan tersedia, batas min/max order dari setting.
 *
 * `paymentProofUrl` harus path di bucket `payment_proofs` yang sudah
 * diawali `${user.id}-` (diverifikasi pemanggil) atau null.
 */
export async function createOrderForUser(
  adminClient: AdminClient,
  user: User,
  rawInput: BookingInput,
  paymentProofUrl: string | null,
): Promise<CreateOrderResult> {
  const validatedData = BookingSchema.parse(rawInput)

  const { data: existingUser } = await adminClient
    .from('users')
    .select('id')
    .eq('id', user.id)
    .single()

  if (!existingUser) {
    const { error: insertUserError } = await adminClient.from('users').insert({
      id: user.id,
      full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
      phone: user.user_metadata?.phone || user.phone || '-',
      // B1 SECURITY: user_metadata.role tidak dipercaya (bisa ditulis user
      // sendiri). Auto-create selalu 'user'.
      role: 'user',
    })

    if (insertUserError) {
      return { success: false, error: 'Gagal memvalidasi akun pengguna.' }
    }
  }

  const { data: packageData, error: pkgError } = await adminClient
    .from('service_packages')
    .select('name, customer_price, shift_pattern, duration_hours, is_active')
    .eq('id', validatedData.packageId)
    .single()

  if (pkgError || !packageData) {
    return { success: false, error: 'Paket layanan tidak ditemukan.' }
  }

  // Manual: mitra pilihan customer wajib terverifikasi dan tersedia.
  // Otomatis: tidak ada mitra di awal, dispatch per segmen sesudah bayar
  // terverifikasi, fallback antrean admin bila tidak ada kandidat.
  if (validatedData.mitraSelectionMode === 'manual') {
    const { data: mitraData } = await adminClient
      .from('mitras')
      .select('id, is_verified, is_available')
      .eq('id', validatedData.mitraId)
      .maybeSingle()
    if (!mitraData || !mitraData.is_verified || !mitraData.is_available) {
      return { success: false, error: 'Mitra tidak tersedia atau belum terverifikasi.' }
    }
  }

  const { data: hospitalData } = await adminClient
    .from('hospitals')
    .select('id')
    .eq('id', validatedData.hospitalId)
    .maybeSingle()
  if (!hospitalData) {
    return { success: false, error: 'Rumah sakit tidak ditemukan.' }
  }

  if (validatedData.startDate) {
    const startAt = new Date(`${validatedData.startDate}T${validatedData.startTime || '00:00'}:00+07:00`)
    if (!Number.isNaN(startAt.getTime()) && startAt.getTime() < Date.now() - 60 * 60 * 1000) {
      return { success: false, error: 'Tanggal layanan tidak boleh di masa lalu.' }
    }
  }

  // Satu rumus: customer_price paket adalah total, tidak dikalikan durasi.
  if (!packageData.is_active) {
    return { success: false, error: 'Paket ini sudah tidak aktif. Silakan pilih paket lain.' }
  }
  const shiftPattern = packageData.shift_pattern || defaultShiftPattern(packageData.duration_hours)
  const invalidPackage = validatePackageInput({
    durationHours: packageData.duration_hours,
    customerPrice: Number(packageData.customer_price),
    shiftPattern,
  })
  if (invalidPackage) return { success: false, error: invalidPackage }
  if (validatedData.durationHours !== packageData.duration_hours) {
    return { success: false, error: 'Durasi tidak sesuai paket yang dipilih.' }
  }
  const totalAmount = Number(packageData.customer_price)

  const { data: settingRows } = await adminClient
    .from('system_settings')
    .select('setting_key, setting_value')
    .in('setting_key', ['commission_percentage', 'max_order_amount'])
  const settings = new Map((settingRows ?? []).map((s) => [s.setting_key, s.setting_value]))
  const commissionRate = Math.min(100, Math.max(0, Number(settings.get('commission_percentage') ?? 15) || 0))
  const maxOrder = Number(settings.get('max_order_amount') ?? 0) || 0
  if (maxOrder > 0 && totalAmount > maxOrder) {
    return { success: false, error: `Total pesanan melebihi maksimum Rp ${maxOrder.toLocaleString('id-ID')}.` }
  }
  const breakdown = buildPriceBreakdown({ customerPrice: totalAmount, shiftPattern, commissionRate })
  const mitraEarnings = breakdown.mitraEarningTotal
  const orderNumber = `PGH-${new Date().getFullYear()}${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`

  const patientCondition = [
    validatedData.diagnosis,
    validatedData.roomNumber ? `Ruangan: ${validatedData.roomNumber}` : '',
  ]
    .filter(Boolean)
    .join(' | ')

  const orderNotes =
    [
      validatedData.durationHours ? `Durasi: ${validatedData.durationHours} jam` : '',
      validatedData.specialNotes ? `Catatan: ${validatedData.specialNotes}` : '',
    ]
      .filter(Boolean)
      .join(' | ') || null

  // Jam mulai adalah jam dinding WIB: offset +07:00 wajib, tanpa itu
  // timestamptz membaca 09.00 sebagai UTC dan tampil 16.00 WIB.
  const startDatetime =
    validatedData.startDate && validatedData.startTime
      ? `${validatedData.startDate}T${validatedData.startTime}:00+07:00`
      : validatedData.startDate
        ? `${validatedData.startDate}T00:00:00+07:00`
        : null

  const { data: orderData, error: orderError } = await adminClient
    .from('orders')
    .insert({
      order_number: orderNumber,
      user_id: user.id,
      mitra_id: validatedData.mitraSelectionMode === 'manual' ? validatedData.mitraId : null,
      mitra_selection_mode: validatedData.mitraSelectionMode,
      package_name_snapshot: packageData.name,
      customer_price_snapshot: breakdown.customerPrice,
      commission_amount_snapshot: breakdown.commissionAmount,
      mitra_earning_total_snapshot: breakdown.mitraEarningTotal,
      hospital_id: validatedData.hospitalId,
      package_id: validatedData.packageId,
      patient_name: validatedData.patientName,
      patient_age: validatedData.patientAge,
      patient_condition: patientCondition,
      // Bukti sudah terunggah saat booking -> verifikasi admin yang berikutnya.
      status: paymentProofUrl ? 'verifying_payment' : 'pending_payment',
      total_amount: totalAmount,
      mitra_earnings: mitraEarnings,
      commission_rate: commissionRate,
      start_datetime: startDatetime,
      order_notes: orderNotes,
    })
    .select()
    .single()

  if (orderError) {
    console.error('Create order failed:', orderError)
    return { success: false, error: 'Gagal membuat pesanan. Silakan coba lagi.' }
  }

  const { error: paymentError } = await adminClient.from('payments').insert({
    order_id: orderData.id,
    amount: totalAmount,
    proof_of_transfer_url: paymentProofUrl,
    status: 'pending',
  })

  if (paymentError) {
    console.error('Create payment failed:', paymentError)
    await adminClient.from('orders').delete().eq('id', orderData.id)
    return { success: false, error: 'Gagal menyimpan pembayaran. Pesanan dibatalkan otomatis, silakan coba lagi.' }
  }

  // Segmen shift: 12 jam = 8+4 dua mitra, 24 jam = 8+8+8 tiga mitra.
  // Paket 7 hari x 8 jam: segmen harian pada jam mulai yang sama.
  const startMs = new Date(`${validatedData.startDate}T${validatedData.startTime}:00+07:00`).getTime()
  const daily = shiftPattern.includes('x')
  let cursor = startMs
  const segmentRows = breakdown.segments.map((seg) => {
    const startsAt = daily
      ? startMs + (seg.segmentIndex - 1) * 24 * 60 * 60 * 1000
      : cursor
    const endsAt = startsAt + seg.hours * 60 * 60 * 1000
    cursor = endsAt
    return {
      order_id: orderData.id,
      segment_index: seg.segmentIndex,
      starts_at: new Date(startsAt).toISOString(),
      ends_at: new Date(endsAt).toISOString(),
      mitra_id: validatedData.mitraSelectionMode === 'manual' && seg.segmentIndex === 1 ? validatedData.mitraId : null,
      // Manual customer: mitra pilihan belum menerima. Segmen
      // 'ditawarkan' tanpa offered_at; tawaran resmi + batas terima
      // baru dimulai sesudah pembayaran terverifikasi.
      status: validatedData.mitraSelectionMode === 'manual' && seg.segmentIndex === 1 ? 'ditawarkan' : 'menunggu_mitra',
      assignment_source: validatedData.mitraSelectionMode === 'manual' && seg.segmentIndex === 1 ? 'manual_customer' : null,
      customer_price_share: seg.customerPriceShare,
      mitra_earning: seg.mitraEarning,
    }
  })
  const { error: segmentError } = await adminClient.from('order_segments').insert(segmentRows)
  if (segmentError) {
    console.error('Create segments failed:', segmentError)
    await adminClient.from('orders').delete().eq('id', orderData.id)
    return { success: false, error: 'Gagal membuat jadwal shift. Pesanan dibatalkan otomatis, silakan coba lagi.' }
  }

  // Timeline transparan: kapan dibuat, mode pemilihan mitra, jumlah segmen.
  await adminClient.from('order_timeline').insert({
    order_id: orderData.id,
    event_type: 'created',
    status_after: paymentProofUrl ? 'verifying_payment' : 'pending_payment',
    details: {
      mitra_selection_mode: validatedData.mitraSelectionMode,
      segment_count: segmentRows.length,
      shift_pattern: shiftPattern,
      customer_price: breakdown.customerPrice,
      note: validatedData.mitraSelectionMode === 'otomatis'
        ? 'Mitra dipilih otomatis per segmen sesudah pembayaran terverifikasi. Bila tidak ada kandidat, admin yang memilih.'
        : 'Mitra dipilih sendiri oleh customer untuk segmen pertama.',
    },
    triggered_by: 'user',
    created_by: user.id,
  })

  return { success: true, orderId: orderData.id, orderNumber, totalAmount, breakdown, segmentCount: segmentRows.length }
}

/** Normalisasi URL bukti transfer menjadi path bucket milik user. */
export function normalizeProofPath(userId: string, proof: string | null): string | null | 'invalid' {
  if (!proof) return null
  const marker = '/payment_proofs/'
  const idx = proof.indexOf(marker)
  const path = idx >= 0 ? proof.slice(idx + marker.length) : proof
  if (!path.startsWith(`${userId}-`) || path.includes('..') || path.includes('\\')) {
    return 'invalid'
  }
  return path
}
