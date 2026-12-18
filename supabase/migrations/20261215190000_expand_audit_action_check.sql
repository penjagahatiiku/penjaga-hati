-- Perluas nilai action audit untuk approve/reject mitra dan aksi operasional lain.
-- Nilai lama dipertahankan agar baris historis tetap valid.
ALTER TABLE public.admin_activity_log
  DROP CONSTRAINT IF EXISTS check_action;

ALTER TABLE public.admin_activity_log
  ADD CONSTRAINT check_action CHECK (
    action IN (
      'verify_payment', 'reject_payment', 'register_mitra', 'approve_mitra', 'reject_mitra',
      'update_mitra', 'suspend_mitra', 'unsuspend_mitra', 'suspend_user', 'unsuspend_user',
      'assign_mitra', 'update_order_status', 'add_hospital', 'update_hospital', 'delete_hospital',
      'add_package', 'update_package', 'delete_package', 'respond_review', 'system_setting_update',
      'update_admin_profile', 'approve_withdrawal', 'reject_withdrawal', 'resolve_dispute'
    )
  );
