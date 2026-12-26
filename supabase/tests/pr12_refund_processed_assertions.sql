DO $$ BEGIN
  IF has_function_privilege('anon','public.process_refund_transaction(uuid,uuid,text)','EXECUTE') THEN
    RAISE EXCEPTION 'PR-12 gagal: RPC processed terbuka untuk anon'; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_name='order_cancellations' AND column_name='refund_proof_path') THEN
    RAISE EXCEPTION 'PR-12 gagal: kolom bukti refund tidak ada'; END IF;
END $$;
