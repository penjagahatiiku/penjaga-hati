// Tipe minimal data master yang dipakai alur booking (dari query Supabase).
export type BookingHospital = { id: string; name?: string | null; city?: string | null; address?: string | null };

export type BookingMitraUser = { full_name?: string | null; avatar_url?: string | null };

export type BookingMitra = {
  id: string;
  gender?: string | null;
  specializations?: string[] | null;
  average_rating?: number | null;
  users?: BookingMitraUser | BookingMitraUser[] | null;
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
