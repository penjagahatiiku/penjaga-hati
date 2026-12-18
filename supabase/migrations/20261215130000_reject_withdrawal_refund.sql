-- Refund saldo saat penarikan ditolak admin/owner.
-- Saldo dipotong RPC request_withdrawal_transaction saat pengajuan;
-- bila ditolak, kembalikan secara atomik.

CREATE OR REPLACE FUNCTION public.reject_withdrawal_refund(
  p_withdrawal_id UUID,
  p_mitra_id UUID,
  p_amount NUMERIC
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.mitras
  SET balance = balance + p_amount
  WHERE id = p_mitra_id AND balance IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.reject_withdrawal_refund(UUID, UUID, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reject_withdrawal_refund(UUID, UUID, NUMERIC) TO service_role;
