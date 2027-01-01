import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/**
 * Input bersama (PR-27, Bagian 5.3): label permanen di atas, bantuan
 * di bawah label bila perlu, error di bawah input dengan teks yang
 * menyebut cara memperbaiki. Placeholder tidak pernah jadi label.
 * Error terhubung lewat aria-describedby dan diumumkan pembaca layar.
 */
export const inputClass =
  "min-h-[48px] w-full rounded-control border border-[#7d9484] bg-surface px-4 text-base text-ink placeholder:text-muted focus:border-brand disabled:bg-page disabled:text-muted";

export const inputErrorClass = "border-danger";

function FieldShell({
  id,
  label,
  help,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-base font-bold text-ink">
        {label}
        {required ? <span className="text-danger"> (wajib)</span> : null}
      </label>
      {help ? (
        <p id={`${id}-bantuan`} className="mb-1 text-base text-muted">
          {help}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-base font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type FieldProps = {
  id: string;
  label: string;
  help?: string;
  error?: string;
};

export function TextField({
  id,
  label,
  help,
  error,
  required,
  ...rest
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell id={id} label={label} help={help} error={error} required={required}>
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={[help ? `${id}-bantuan` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined}
        className={`min-h-[48px] rounded-control ${inputClass} ${error ? inputErrorClass : ""}`}
        {...rest}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  id,
  label,
  help,
  error,
  required,
  maxLength,
  value,
  ...rest
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const length = typeof value === "string" ? value.length : 0;
  return (
    <FieldShell id={id} label={label} help={help} error={error} required={required}>
      <textarea
        id={id}
        required={required}
        maxLength={maxLength}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={[help ? `${id}-bantuan` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined}
        className={`rounded-control ${inputClass} min-h-[96px] py-3 ${error ? inputErrorClass : ""}`}
        {...rest}
      />
      {maxLength ? (
        <p className="mt-1 text-right text-[13px] text-muted">
          {length}/{maxLength} karakter
        </p>
      ) : null}
    </FieldShell>
  );
}

export function SelectField({
  id,
  label,
  help,
  error,
  required,
  children,
  ...rest
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <FieldShell id={id} label={label} help={help} error={error} required={required}>
      <select
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={[help ? `${id}-bantuan` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined}
        className={`min-h-[48px] rounded-control ${inputClass} ${error ? inputErrorClass : ""}`}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
}
