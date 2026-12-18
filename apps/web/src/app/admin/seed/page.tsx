'use client';

import { useState } from 'react';
import { applySeedData } from './actions';

export default function SeedPage() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('Klik tombol untuk menerapkan data uji. Jangan gunakan di production.');

  const applyData = async () => {
    if (!window.confirm('Terapkan data uji sekarang? Operasi ini membuat data contoh baru.')) return;
    setStatus('loading');
    setMessage('Menerapkan data ujiâ€¦');
    try {
      const result = await applySeedData();
      if (result.success) {
        setStatus('success');
        setMessage(result.message || 'Data setup applied successfully');
      } else {
        setStatus('error');
        setMessage(result.error || 'Failed to apply data');
      }
    } catch (error) {
      setStatus('error');
      setMessage((error instanceof Error ? error.message : "Terjadi kesalahan.") || 'Error occurred');
    }
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden gap-6 p-8">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-bold text-brand-navy text-2xl">Test Data Setup</h1>
          <p className="text-gray-600 text-sm mt-2">Data uji hanya diterapkan saat tombol ditekan.</p>
        </div>

        <button
          type="button"
          onClick={applyData}
          disabled={status === 'loading'}
          className="w-fit rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50"
        >
          {status === 'loading' ? 'Menerapkanâ€¦' : 'Terapkan Data Uji'}
        </button>

        <div className={`p-4 rounded-lg border ${
          status === 'loading' ? 'bg-blue-50 border-blue-200' :
          status === 'success' ? 'bg-emerald-50 border-emerald-200' :
          status === 'error' ? 'bg-red-50 border-red-200' :
          'bg-slate-50 border-slate-200'
        }`}>
          <h3 className={`font-semibold mb-2 ${
            status === 'loading' ? 'text-blue-900' :
            status === 'success' ? 'text-emerald-900' :
            status === 'error' ? 'text-red-900' :
            'text-slate-700'
          }`}>
            {status === 'loading' ? 'Processing...' :
             status === 'success' ? 'Success' :
             status === 'error' ? 'Error' : 'Siap'}
          </h3>
          <p className={
            status === 'loading' ? 'text-blue-800' :
            status === 'success' ? 'text-emerald-800' :
            status === 'error' ? 'text-red-800' :
            'text-slate-600'
          }>
            {message}
          </p>
        </div>
      </div>
    </div>
  );
}

