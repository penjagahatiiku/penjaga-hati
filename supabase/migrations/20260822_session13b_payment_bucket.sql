-- Pastikan bucket 'payment_proofs' benar-benar ada (policy di session12
-- mengasumsikan bucket sudah dibuat). Aman dijalankan berulang.
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment_proofs', 'payment_proofs', true)
ON CONFLICT (id) DO NOTHING;
