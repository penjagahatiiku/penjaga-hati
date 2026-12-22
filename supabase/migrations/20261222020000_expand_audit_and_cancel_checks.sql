-- Perluas CHECK agar jalur sesi 2026-12-22 sah di DB live:
-- 1. admin_activity_log.action: waiver strike + aktivasi mitra.
-- 2. order_cancellations.cancelled_by: nilai 'owner' dari cancel owner.
-- Tanpa ini insert audit strike dan catatan refund owner ditolak constraint.

ALTER TABLE public.admin_activity_log DROP CONSTRAINT IF EXISTS check_action;
ALTER TABLE public.admin_activity_log ADD CONSTRAINT check_action CHECK (
  action::text = ANY ((ARRAY[
    'verify_payment', 'reject_payment', 'register_mitra', 'approve_mitra',
    'reject_mitra', 'update_mitra', 'suspend_mitra', 'unsuspend_mitra',
    'suspend_user', 'unsuspend_user', 'assign_mitra', 'update_order_status',
    'add_hospital', 'update_hospital', 'delete_hospital', 'add_package',
    'update_package', 'delete_package', 'respond_review',
    'system_setting_update', 'update_admin_profile', 'approve_withdrawal',
    'reject_withdrawal', 'resolve_dispute', 'hide_review', 'publish_review',
    'add_bank_account', 'update_bank_account', 'delete_bank_account',
    'edit_mitra_profile', 'waive_mitra_strike', 'activate_mitra',
    'deactivate_mitra'
  ]::character varying[])::text[])
);

ALTER TABLE public.order_cancellations DROP CONSTRAINT IF EXISTS check_cancelled_by;
ALTER TABLE public.order_cancellations ADD CONSTRAINT check_cancelled_by CHECK (
  cancelled_by::text = ANY ((ARRAY['user', 'mitra', 'admin', 'owner']::character varying[])::text[])
);
