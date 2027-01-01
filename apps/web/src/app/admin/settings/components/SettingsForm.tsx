'use client'

import { useState, useEffect } from 'react'
import { getSystemSettingsAction, updateSystemSettingAction } from '../actions'
import { toast } from 'sonner'
import { Save, Loader2 } from 'lucide-react'
import ConfirmDialog from '@/components/actions/admin/ConfirmDialog'

interface Setting {
  key: string
  label: string
  type: 'number' | 'text'
  unit?: string
  min?: number
  max?: number
  help?: string
  ownerOnly?: boolean
}

const SETTINGS_CONFIG: Setting[] = [
  {
    key: 'commission_percentage',
    ownerOnly: true,
    label: 'Komisi Penjaga Hati',
    type: 'number',
    unit: '%',
    min: 0,
    max: 100,
    help: 'Bagian Penjaga Hati dari harga customer. Mengubah ini mengubah hak mitra pada pesanan berikutnya, bukan pesanan berjalan.'
  },
  {
    key: 'min_withdrawal_amount',
    ownerOnly: true,
    label: 'Minimum Penarikan Saldo Mitra',
    type: 'number',
    unit: 'rupiah',
    help: 'Saldo mitra di bawah jumlah ini belum dapat diajukan penarikan. Nilai rencana Rp100.000.'
  },
  {
    key: 'max_withdrawal_amount',
    ownerOnly: true,
    label: 'Maksimum Penarikan per Pengajuan',
    type: 'number',
    unit: 'rupiah',
    help: 'Batas satu pengajuan penarikan saldo mitra.'
  },
  {
    key: 'order_acceptance_timeout_minutes',
    label: 'Batas Waktu Mitra Menerima Tawaran',
    type: 'number',
    unit: 'menit',
    help: 'Sesudah batas ini tawaran kedaluwarsa dan pencarian mitra berlanjut.'
  },
  {
    key: 'cancellation_refund_percentage',
    ownerOnly: true,
    label: 'Refund Pembatalan',
    type: 'number',
    unit: '%',
    help: 'Bagian pembayaran terverifikasi yang kembali ke customer bila membatalkan sebelum mitra menerima.'
  }
]

export default function SettingsForm() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [edited, setEdited] = useState<Set<string>>(new Set())
  const [original, setOriginal] = useState<Record<string, string>>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [role, setRole] = useState<string | null>(null)

  // Load settings
  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true)
      const result = await getSystemSettingsAction()
      if (result.success) {
        setSettings(result.data)
        setOriginal(result.data)
        setRole(result.role ?? null)
      } else {
        toast.error(`Gagal memuat pengaturan: ${result.error || 'Kesalahan database'}`)
      }
      setLoading(false)
    }
    fetchSettings()
  }, [])

  // Handle change
  const handleChange = (key: string, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }))
    setEdited(prev => new Set([...prev, key]))
  }

  // Save all changes
  const handleSaveAll = async () => {
    setConfirmOpen(false)
    if (edited.size === 0) {
      toast.info('Tidak ada perubahan untuk disimpan')
      return
    }

    setSaving(true)
    let success = 0
    let failed = 0

    for (const key of edited) {
      const result = await updateSystemSettingAction(key, settings[key])
      if (result.success) {
        success++
      } else {
        failed++
        toast.error(`Gagal menyimpan ${key}: ${result.error}`)
      }
    }

    if (failed === 0) {
      toast.success(`${success} pengaturan berhasil disimpan`)
      setOriginal(settings)
      setEdited(new Set())
    } else {
      toast.error(`${failed} pengaturan gagal disimpan`)
    }

    setSaving(false)
  }

  if (loading) {
    return (
      <div className="bg-surface rounded-control border border-line p-8 text-center ">
        <Loader2 className="animate-spin mx-auto mb-3 text-ink" size={32} />
        <p className="text-muted text-sm">Memuat pengaturan sistem...</p>
      </div>
    )
  }

  return (
    <div className="bg-surface rounded-control border border-line  p-8">
      <h2 className="font-bold text-2xl mb-6 text-ink border-b border-line pb-4">Pengaturan</h2>

      <div className="space-y-6 max-w-2xl">
        {SETTINGS_CONFIG.map(config => (
          <div
            key={config.key}
            className={`pb-6 border-b border-line last:border-b-0 ${
              edited.has(config.key) ? 'bg-brand-soft/50 p-4 rounded-control -mx-4 px-4 border border-line' : ''
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-ink tracking-wide">
                {config.label}
                {config.ownerOnly && (
                  <span className="text-[13px] bg-warning-soft text-warning px-2 py-0.5 rounded-control ml-2 font-medium">
                    Khusus owner
                  </span>
                )}
                {edited.has(config.key) && (
                  <span className="text-[13px] bg-line text-brand-strong px-2 py-0.5 rounded-control ml-2 font-medium">
                    Diubah
                  </span>
                )}
              </label>
            </div>

            <div className="flex items-center gap-3">
              <input
                type={config.type}
                value={settings[config.key] || ''}
                onChange={(e) => handleChange(config.key, e.target.value)}
                min={config.min}
                max={config.max}
                className="min-h-[48px] flex-1 px-3 py-2 border border-line rounded-control text-base focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:bg-page transition-colors"
                disabled={saving || (config.ownerOnly && role !== 'owner')}
              />
              {config.unit && (
                <span className="text-muted text-sm font-medium whitespace-nowrap">
                  {config.unit}
                </span>
              )}
            </div>

            {config.help && (
              <p className="text-[13px] text-muted mt-1.5">{config.help}</p>
            )}
          </div>
        ))}
      </div>

      {/* Save Button */}
      <div className="mt-8 pt-6 border-t border-line flex gap-3">
        <button
          onClick={() => setConfirmOpen(true)}
          disabled={saving || edited.size === 0}
          className="min-h-[44px] flex items-center gap-2 px-6 py-2 bg-brand text-white rounded-full font-medium text-sm hover:bg-brand-strong transition-colors disabled:opacity-50 disabled:cursor-not-allowed  cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Menyimpan...
            </>
          ) : (
            <>
              <Save size={16} />
              Simpan Perubahan {edited.size > 0 && `(${edited.size})`}
            </>
          )}
        </button>

        {edited.size > 0 && (
          <button
            onClick={() => {
              // Reset to original settings
              const fetchSettings = async () => {
                const result = await getSystemSettingsAction()
                if (result.success) {
                  setSettings(result.data)
                  setOriginal(result.data)
                  setEdited(new Set())
                  toast.info('Perubahan dibatalkan')
                }
              }
              fetchSettings()
            }}
            disabled={saving}
            className="min-h-[44px] px-6 py-2 bg-surface text-ink border border-line rounded-full font-medium text-sm hover:bg-page transition-colors disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Simpan Perubahan Pengaturan?"
        description="Perubahan berikut berlaku untuk pesanan dan proses berikutnya. Periksa nilai lama ke nilai baru sebelum menyimpan."
        confirmLabel="Simpan Pengaturan"
        pending={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleSaveAll()}
      >
        <ul className="flex flex-col gap-2 text-base text-ink">
          {[...edited].map((key) => {
            const cfg = SETTINGS_CONFIG.find((c) => c.key === key)
            return (
              <li key={key} className="rounded-control border border-line bg-page p-3">
                <span className="font-bold">{cfg?.label ?? key}:</span>{" "}
                {original[key] ?? 'belum tercatat'}{cfg?.unit ? ` ${cfg.unit}` : ''} → {settings[key] ?? ''}{cfg?.unit ? ` ${cfg.unit}` : ''}
              </li>
            )
          })}
        </ul>
      </ConfirmDialog>

      {/* Info Box */}
      <div className="mt-8 p-4 bg-brand-soft border border-line rounded-control">
        <p className="text-sm text-brand-deep">
          <strong>Catatan:</strong> Semua perubahan pengaturan tercatat di log aktivitas dan dapat dipulihkan jika diperlukan.
        </p>
      </div>
    </div>
  )
}
