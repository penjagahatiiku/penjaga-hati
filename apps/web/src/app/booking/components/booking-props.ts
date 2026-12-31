// Tipe minimal data master yang dipakai alur booking (dari query Supabase).
export type BookingHospital = { id: string; name?: string | null; city?: string | null; address?: string | null };

/**
 * Mitra dari RPC aman get_available_mitras (terverifikasi + tersedia).
 * Hanya kolom publik RPC; tidak ada telepon/rekening/GPS.
 * average_rating null = belum ada ulasan nyata, bukan nol/lima.
 */
export type BookingMitra = {
  id: string;
  full_name?: string | null;
  avatar_url?: string | null;
  gender?: string | null;
  specializations?: string[] | null;
  average_rating?: number | string | null;
  total_orders_completed?: number | null;
  experience?: number | null;
  bio?: string | null;
  is_verified?: boolean | null;
};

export type BookingPackage = {
  id: string;
  name?: string | null;
  tier?: string | null;
  customer_price?: number | null;
  shift_pattern?: string | null;
  duration_hours?: number | null;
  description?: string | null;
  features?: string[] | null;
};
