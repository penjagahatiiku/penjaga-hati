"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { inputClass, inputErrorClass } from "@/components/ui/Field";

/**
 * Input kata sandi label permanen dengan tombol tampilkan dan
 * sembunyikan berlabel teks untuk pembaca layar (PR-28). Mendukung
 * mode terkendali (value) dan formulir server action (name saja).
 */
export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  helpText,
  error,
  required = true,
  minLength,
}: {
  id: string;
  label: string;
  value?: string;
  onChange?: (value: string) => void;
  autoComplete: string;
  helpText?: string;
  error?: string;
  required?: boolean;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-base font-bold text-ink">
        {label}
        {required ? <span className="text-danger"> (wajib)</span> : null}
      </label>
      {helpText ? (
        <p id={`${id}-bantuan`} className="mb-1 text-base text-muted">
          {helpText}
        </p>
      ) : null}
      <div className="relative">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          value={value}
          onChange={onChange ? (event) => onChange(event.target.value) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [helpText ? `${id}-bantuan` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined
          }
          className={`${inputClass} pr-12 ${error ? inputErrorClass : ""}`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
          aria-pressed={visible}
          className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-brand-soft"
        >
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1 text-base font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
