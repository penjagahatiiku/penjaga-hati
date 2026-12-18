-- RPC saldo menulis mitra_ledger dalam transaksi yang sama (atomik).

CREATE OR REPLACE FUNCTION public.complete_order_transaction(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_order RECORD;
    v_payment_status VARCHAR;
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

    IF v_order.mitra_id IS NULL THEN
        RAISE EXCEPTION 'Pesanan ini belum memiliki mitra pengampu.';
    END IF;

    SELECT status INTO v_payment_status
    FROM public.payments
    WHERE order_id = p_order_id
    LIMIT 1;

    IF v_payment_status IS DISTINCT FROM 'verified' THEN
        RAISE EXCEPTION 'Pembayaran belum diverifikasi, tidak dapat diselesaikan.';
    END IF;

    UPDATE public.orders
    SET status = 'completed',
        actual_completion_time = NOW()
    WHERE id = p_order_id;

    UPDATE public.mitras
    SET balance = balance + COALESCE(v_order.mitra_earnings, 0)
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

CREATE OR REPLACE FUNCTION public.request_withdrawal_transaction(
    p_mitra_id uuid, p_amount numeric,
    p_bank_name character varying, p_bank_account_number character varying, p_bank_account_name character varying
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_current_balance NUMERIC(15,2);
    v_withdrawal_id UUID;
    v_new_balance NUMERIC(15,2);
BEGIN
    SELECT balance INTO v_current_balance
    FROM public.mitras
    WHERE id = p_mitra_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Mitra tidak ditemukan.';
    END IF;

    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'Jumlah penarikan harus lebih besar dari 0.';
    END IF;

    IF v_current_balance < p_amount THEN
        RAISE EXCEPTION 'Saldo tidak mencukupi.';
    END IF;

    UPDATE public.mitras
    SET balance = balance - p_amount
    WHERE id = p_mitra_id
    RETURNING balance INTO v_new_balance;

    INSERT INTO public.mitra_withdrawals (mitra_id, amount, bank_name, bank_account_number, bank_account_name, status)
    VALUES (p_mitra_id, p_amount, p_bank_name, p_bank_account_number, p_bank_account_name, 'pending')
    RETURNING id INTO v_withdrawal_id;

    INSERT INTO public.mitra_ledger (mitra_id, withdrawal_id, entry_type, amount, balance_after, note)
    VALUES (p_mitra_id, v_withdrawal_id, 'withdrawal', -p_amount, COALESCE(v_new_balance, 0), 'Pengajuan penarikan');

    RETURN jsonb_build_object(
        'success', true,
        'withdrawal_id', v_withdrawal_id,
        'new_balance', v_current_balance - p_amount
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.reject_withdrawal_refund(p_withdrawal_id uuid, p_mitra_id uuid, p_amount numeric)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    v_new_balance NUMERIC(15,2);
BEGIN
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
