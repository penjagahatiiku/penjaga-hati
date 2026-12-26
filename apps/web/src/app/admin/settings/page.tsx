'use client'

import SettingsForm from './components/SettingsForm'

export default function AdminSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1 shrink-0 mb-2">
        <h1 className="font-bold text-ink text-2xl">Pengaturan</h1>
        <p className="text-muted text-sm">Satu sumber pengaturan yang sama untuk admin dan owner. Setiap perubahan tercatat di log aktivitas.</p>
      </div>

      {/* Settings Form */}
      <div className="flex-1 overflow-y-auto">
        <SettingsForm />
      </div>
    </div>
  )
}
