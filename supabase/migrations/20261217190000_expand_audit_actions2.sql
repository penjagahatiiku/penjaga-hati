-- Moderasi ulasan + CRUD rekening bank: tambah nilai action audit baru.
ALTER TABLE public.admin_activity_log
  DROP CONSTRAINT IF EXISTS admin_activity_log_action_check;

ALTER TABLE public.admin_activity_log
  ADD CONSTRAINT admin_activity_log_action_check CHECK (
    action::text = ANY ((ARRAY[
      'verify_payment','reject_payment','register_mitra','approve_mitra','reject_mitra',
      'update_mitra','suspend_mitra','unsuspend_mitra','suspend_user','unsuspend_user',
      'assign_mitra','update_order_status','add_hospital','update_hospital','delete_hospital',
      'add_package','update_package','delete_package','respond_review','system_setting_update',
      'update_admin_profile','approve_withdrawal','reject_withdrawal','resolve_dispute',
      'hide_review','publish_review','add_bank_account','update_bank_account','delete_bank_account'
    ]::character varying[])::text[])
  );
