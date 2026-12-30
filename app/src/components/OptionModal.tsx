import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { errorDetails } from '../pages/auth/Form';

export function Modal({ title, onClose, busy = false, returnFocus, children }: { title: string; onClose: () => void; busy?: boolean; returnFocus: HTMLElement | null; children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = returnFocus ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    dialog.current?.querySelector<HTMLElement>('[data-autofocus], input, select, button')?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, [returnFocus]);

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="option-title" className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-white p-6 shadow-xl" onKeyDown={(event) => {
      if (event.key === 'Escape' && !busy) { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab') return;
      const focusable = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled)');
      if (!focusable?.length) return;
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}>
      <h2 id="option-title" className="text-xl font-bold text-ink">{title}</h2>
      {children}
    </div>
  </div>;
}

export function OptionModal({ title, label, onClose, onSave, returnFocus }: { title: string; label: string; onClose: () => void; onSave: (name: string) => Promise<void>; returnFocus: HTMLElement | null }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError('Informe um nome.'); input.current?.focus(); return; }
    setBusy(true); setError('');
    try { await onSave(name.trim()); }
    catch (reason) { setError(errorDetails(reason).errors.label ?? errorDetails(reason).message); }
    finally { setBusy(false); }
  }

  return <Modal title={title} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    <form className="mt-5 space-y-5" noValidate onSubmit={submit}>
      <div><label htmlFor="option-name" className="mb-2 block text-sm font-semibold text-ink">{label}</label><input ref={input} data-autofocus id="option-name" className="auth-input" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'option-error' : undefined} />{error && <p id="option-error" role="alert" className="mt-2 text-sm text-[#a33232]">{error}</p>}</div>
      <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted" onClick={onClose}>Cancelar</button><button type="submit" disabled={busy} className="min-h-12 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? 'Salvando...' : 'Salvar'}</button></div>
    </form>
  </Modal>;
}
