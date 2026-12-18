-- Hardening audit 2026-12-18 (migrasi forward; file lama TIDAK diubah).
--
-- Isi:
--  1. ACL RPC keuangan: REVOKE PUBLIC/anon/authenticated, GRANT service_role saja.
--     (complete_order_transaction + request_withdrawal_transaction sebelumnya
--     tak pernah di-REVOKE di 36 migrasi -> EXECUTE default PUBLIC.)
--  2. reject_withdrawal_refund diperkuat: kunci baris withdrawal, RAISE bila
--     status != 'pending' atau amount salah, kredit + ledger satu transaksi.
--  3. complete_order_transaction diperketat: RAISE kecuali status='service_done',
--     EXISTS payment verified (bukan LIMIT 1), increment counter atomik di RPC.
--  4. CHECK kanonis admin_activity_log + order_timeline: DROP kedua nama
--     constraint lama (20261217 salah nama DROP), ADD satu CHECK = union
--     semua literal lama+baru + literal yang dipakai kode tapi belum terdaftar.
--  5. RLS deny-by-design: ENABLE + REVOKE untuk tabel sensitif tanpa policy.
--  6. Index query panas (IF NOT EXISTS).
--
-- PRASYARAT SEBELUM PUSH (verifikasi live, sesuaikan bila hasil beda):
--   SELECT proname, proacl FROM pg_proc WHERE proname IN
--     ('complete_order_transaction','request_withdrawal_transaction','reject_withdrawal_refund');
--   SELECT indexname FROM pg_indexes WHERE tablename IN ('orders','payments');
--   SELECT column_name FROM information_schema.columns
--     WHERE table_name='reviews' AND column_name='status';
-- Rollback: definisi lama ada di 20261217220000_ledger_rpcs.sql (jangan edit file itu).

-- ============================================================
-- 1. ACL RPC KEUANGAN
-- ============================================================
ALTER FUNCTION public.complete_order_transaction(uuid) SET search_path = public;
ALTER FUNCTION public.request_withdrawal_transaction(uuid, numeric, character varying, character varying, character varying) SET search_path = public;
ALTER FUNCTION public.reject_withdrawal_refund(uuid, uuid, numeric) SET search_path = public;

REVOKE ALL ON FUNCTION public.complete_order_transaction(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.request_withdrawal_transaction(uuid, numeric, character varying, character varying, character varying) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_withdrawal_refund(uuid, uuid, numeric) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.complete_order_transaction(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.request_withdrawal_transaction(uuid, numeric, character varying, character varying, character varying) TO service_role;
GRANT EXECUTE ON FUNCTION public.reject_withdrawal_refund(uuid, uuid, numeric) TO service_role;

-- ============================================================
-- 2. REFUND PENARIKAN: guard status + idempotensi di dalam RPC
-- ============================================================
CREATE OR REPLACE FUNCTION public.reject_withdrawal_refund(
    p_withdrawal_id uuid, p_mitra_id uuid, p_amount numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_status text;
    v_mitra_id uuid;
    v_amount numeric(15,2);
    v_new_balance numeric(15,2);
BEGIN
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'Jumlah refund tidak valid.';
    END IF;

    SELECT status, mitra_id, amount
    INTO v_status, v_mitra_id, v_amount
    FROM public.mitra_withdrawals
    WHERE id = p_withdrawal_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Penarikan tidak ditemukan.';
    END IF;

    IF v_status <> 'pending' THEN
        RAISE EXCEPTION 'Penarikan sudah diproses (status: %).', v_status;
    END IF;

    IF v_mitra_id <> p_mitra_id OR v_amount <> p_amount THEN
        RAISE EXCEPTION 'Data refund tidak cocok dengan penarikan.';
    END IF;

    UPDATE public.mitras
    SET balance = balance + p_amount
    WHERE id = p_mitra_id AND balance IS NOT NULL
    RETURNING balance INTO v_new_balance;

    IF FOUND THEN
        INSERT INTO public.mitra_ledger (mitra_id, withdrawal_id, entry_type, amount, balance_after, note)
        VALUES (p_mitra_id, p_withdrawal_id, 'refund', p_amount, COALESCE(v_new_balance, 0), 'Refund penarikan ditolak');
    END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.reject_withdrawal_refund(uuid, uuid, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reject_withdrawal_refund(uuid, uuid, numeric) TO service_role;

-- Satu baris refund per penarikan (refund ganda mustahil di level schema).
CREATE UNIQUE INDEX IF NOT EXISTS idx_mitra_ledger_one_refund_per_withdrawal
    ON public.mitra_ledger (withdrawal_id)
    WHERE entry_type = 'refund' AND withdrawal_id IS NOT NULL;

-- ============================================================
-- 3. COMPLETE ORDER: hanya dari service_done + EXISTS verified + counter atomik
-- ============================================================
CREATE OR REPLACE FUNCTION public.complete_order_transaction(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_order RECORD;
    v_new_balance NUMERIC(15,2);
BEGIN
    SELECT id, mitra_id, status, mitra_earnings
    INTO v_order
    FROM public.orders
    WHERE id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Pesanan tidak ditemukan.';
    END IF;

    IF v_order.status = 'completed' THEN
        RAISE EXCEPTION 'Pesanan ini sudah diselesaikan.';
    END IF;

    IF v_order.status <> 'service_done' THEN
        RAISE EXCEPTION 'Pesanan belum selesai dikerjakan mitra (status: %).', v_order.status;
    END IF;

    IF v_order.mitra_id IS NULL THEN
        RAISE EXCEPTION 'Pesanan ini belum memiliki mitra pengampu.';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.payments
        WHERE order_id = p_order_id AND status = 'verified'
    ) THEN
        RAISE EXCEPTION 'Pembayaran belum diverifikasi, tidak dapat diselesaikan.';
    END IF;

    UPDATE public.orders
    SET status = 'completed',
        actual_completion_time = NOW()
    WHERE id = p_order_id;

    UPDATE public.mitras
    SET balance = balance + COALESCE(v_order.mitra_earnings, 0),
        total_orders_completed = COALESCE(total_orders_completed, 0) + 1
    WHERE id = v_order.mitra_id
    RETURNING balance INTO v_new_balance;

    INSERT INTO public.mitra_ledger (mitra_id, order_id, entry_type, amount, balance_after, note)
    VALUES (
        v_order.mitra_id, p_order_id, 'earning',
        COALESCE(v_order.mitra_earnings, 0), COALESCE(v_new_balance, 0),
        'Pendapatan pesanan selesai'
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_order_transaction(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_order_transaction(uuid) TO service_role;

-- ============================================================
-- 4. CHECK KANONIS (DROP kedua nama, ADD satu union lengkap)
-- ============================================================
ALTER TABLE public.admin_activity_log
  DROP CONSTRAINT IF EXISTS check_action,
  DROP CONSTRAINT IF EXISTS admin_activity_log_action_check;

ALTER TABLE public.admin_activity_log
  ADD CONSTRAINT check_action CHECK (
    action IN (
      'verify_payment', 'reject_payment', 'register_mitra', 'approve_mitra', 'reject_mitra',
      'update_mitra', 'suspend_mitra', 'unsuspend_mitra', 'suspend_user', 'unsuspend_user',
      'assign_mitra', 'update_order_status', 'add_hospital', 'update_hospital', 'delete_hospital',
      'add_package', 'update_package', 'delete_package', 'respond_review', 'system_setting_update',
      'update_admin_profile', 'approve_withdrawal', 'reject_withdrawal', 'resolve_dispute',
      'hide_review', 'publish_review', 'add_bank_account', 'update_bank_account', 'delete_bank_account',
      'edit_mitra_profile'
    )
  );

ALTER TABLE public.order_timeline
  DROP CONSTRAINT IF EXISTS check_event_type,
  DROP CONSTRAINT IF EXISTS order_timeline_event_type_check;

ALTER TABLE public.order_timeline
  ADD CONSTRAINT check_event_type CHECK (
    event_type IN (
      'created', 'payment_pending', 'payment_verified', 'payment_rejected',
      'mitra_assigned', 'mitra_accepted', 'mitra_rejected',
      'in_transit', 'arrived', 'in_progress', 'completed', 'cancelled', 'reviewed',
      'rescheduled', 'admin_status_change', 'owner_status_change'
    )
  );

ALTER TABLE public.order_timeline
  DROP CONSTRAINT IF EXISTS check_triggered_by;

ALTER TABLE public.order_timeline
  ADD CONSTRAINT check_triggered_by CHECK (
    triggered_by IN ('user', 'mitra', 'admin', 'owner', 'system')
  );

-- ============================================================
-- 5. RLS DENY-BY-DESIGN (tabel sensitif: tanpa policy = service_role only)
-- ============================================================
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mitra_availability_schedule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.system_settings FROM anon, authenticated;
REVOKE ALL ON public.bank_accounts FROM anon, authenticated;
REVOKE ALL ON public.mitra_availability_schedule FROM anon, authenticated;
REVOKE ALL ON public.hospitals FROM anon, authenticated;

-- service_packages: baca publik dipertahankan eksplisit, tulis hanya service_role.
REVOKE ALL ON public.service_packages FROM anon, authenticated;
GRANT SELECT ON public.service_packages TO anon, authenticated;

-- ============================================================
-- 6. INDEX QUERY PANAS
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_orders_mitra_status_created
    ON public.orders (mitra_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_service_done_completion
    ON public.orders (actual_completion_time)
    WHERE status = 'service_done';

CREATE INDEX IF NOT EXISTS idx_payments_order_status
    ON public.payments (order_id, status);

CREATE INDEX IF NOT EXISTS idx_payments_pending_created
    ON public.payments (created_at)
    WHERE status IN ('pending', 'submitted');
