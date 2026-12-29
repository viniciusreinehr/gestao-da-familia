import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ApiError } from '../../api';

export type Errors = Record<string, string>;

export function Field({ id, label, value, onChange, type = 'text', autoComplete, error, hint, placeholder }: {
  id: string; label: string; value: string; onChange: (value: string) => void; type?: string; autoComplete?: string;
  error?: string; hint?: string; placeholder?: string;
}) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  const description = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-ink">{label}</label>
      <div className="relative">
        <input id={id} name={id} className={`auth-input ${isPassword ? 'pr-14' : ''}`} type={isPassword && visible ? 'text' : type}
          autoComplete={autoComplete} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={description} maxLength={isPassword ? 72 : undefined} />
        {isPassword && <button type="button" aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
          aria-pressed={visible} onClick={() => setVisible(!visible)}
          className="absolute inset-y-0 right-1 my-1 flex min-h-10 min-w-10 items-center justify-center rounded-lg text-brand">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5">
            <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
            {visible && <path d="m3 3 18 18" />}
          </svg>
        </button>}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 text-sm text-[#a33232]">{error}</p>}
    </div>
  );
}

export function Alert({ children, success = false }: { children: ReactNode; success?: boolean }) {
  return <div role={success ? 'status' : 'alert'} className={`rounded-xl border p-4 text-sm ${success ? 'border-[#b8dec9] bg-[#eaf6ef] text-[#146447]' : 'border-[#f0c8c8] bg-[#fbecec] text-[#a33232]'}`}>{children}</div>;
}

export function Submit({ children, busy }: { children: ReactNode; busy: boolean }) {
  return <button className="auth-button" type="submit" disabled={busy}>{busy ? 'Aguarde...' : children}</button>;
}

export function Card({ title, subtitle, children, onSubmit }: { title: string; subtitle: string; children: ReactNode; onSubmit?: (event: FormEvent) => void }) {
  return <section className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8">
    <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
    <p className="mb-6 mt-2 text-sm leading-6 text-muted">{subtitle}</p>
    {onSubmit ? <form className="space-y-5" noValidate onSubmit={onSubmit}>{children}</form> : children}
  </section>;
}

export function errorDetails(error: unknown): { message: string; errors: Errors } {
  return error instanceof ApiError ? { message: error.message, errors: error.errors }
    : { message: error instanceof Error ? error.message : 'Não foi possível concluir. Tente novamente.', errors: {} };
}
