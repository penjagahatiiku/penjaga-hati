<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Penjaga-hati — Konteks Proyek

## Stack
- Next.js (versi dengan breaking changes, lihat AGENTS.md di atas)
- Supabase (migrations di `supabase/migrations/`)
- App Router (`apps/web/src/app/`)

## Direktori utama
- `apps/web/src/app/user/`, `mitra/`, `owner/`, `admin/` — route handlers per role
- `supabase/migrations/` — migrasi DB, terbaru `20261123165000_fix_payment_verification.sql`

## Catatan
- File `.env.local` dan `.env` mengandung secret, jangan tampilkan di chat maupun artifact.
- Perintah destruktif butuh konfirmasi eksplisit.

## Agent skills

### Issue tracker

GitHub Issues di repo ini (`penjaga-hatiiku/penjaga-hati`), dikelola lewat `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Lima label default: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` di root + ADR di `docs/adr/`. See `docs/agents/domain.md`.
