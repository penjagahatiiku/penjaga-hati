-- Jalankan di staging sesudah migrasi PR-11.
DO $$ BEGIN
  IF has_function_privilege('anon','public.reject_withdrawal_transaction(uuid,uuid,text)','EXECUTE')
     OR has_function_privilege('authenticated','public.reject_withdrawal_transaction(uuid,uuid,text)','EXECUTE') THEN
    RAISE EXCEPTION 'PR-11 gagal: RPC refund penarikan terbuka untuk klien';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname='uq_mitra_ledger_withdrawal_refund') THEN
    RAISE EXCEPTION 'PR-11 gagal: unique index refund penarikan tidak ada';
  END IF;
END $$;
