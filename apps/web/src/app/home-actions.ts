'use server'

import { createClient } from '@/utils/supabase/server'

// Action publik (landing): anon client + kolom eksplisit sesuai konsumsi
// HomeClient. Sebelumnya service_role + select('*') tanpa auth — siapa pun
// menerima semua kolom semua paket + error DB mentah. Tabel memang punya
// policy publik SELECT (Everyone_can_read_service_packages), jadi anon cukup.
// ponytail: tidak ada kolom is_active di service_packages (nonaktif = delete
// ditolak bila terpakai order); tambah filter bila kolom itu dibuat nanti.
export async function getHomePackagesAction() {
  try {
    const supabase = await createClient()
    const { data: pkgData, error } = await supabase
      .from('service_packages')
      .select('id, name, customer_price, shift_pattern, duration_hours')
      .order('customer_price', { ascending: true });

    if (error) throw error;
    return { success: true, packages: pkgData || [] };
  } catch (err) {
    console.error('getHomePackagesAction Error:', err);
    return { success: false, error: 'Gagal memuat paket layanan.', packages: [] };
  }
}

