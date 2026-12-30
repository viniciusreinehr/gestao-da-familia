import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Account, AccountPayment } from '../api';
import { Modal } from '../components/OptionModal';
import { MoneyInput } from '../components/MoneyInput';
import { amount, cents } from '../money';
import { errorDetails } from './auth/Form';
import type { Errors } from './auth/Form';

function currentDate(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  return `${parts.find((part) => part.type === 'year')!.value}-${parts.find((part) => part.type === 'month')!.value}-${parts.find((part) => part.type === 'day')!.value}`;
}

function paymentDate(period: string, dueDate: string | null): string {
  const today = currentDate();
  if (period === today.slice(0, 7)) return today;
  if (dueDate) {
    const day = Math.min(Number(dueDate.slice(8, 10)), new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0).getDate());
    return `${period}-${String(day).padStart(2, '0')}`;
  }
  return `${period}-01`;
}

export function AccountPaymentModal({ account, period, onClose, onSave, returnFocus }: { account: Account; period: string; onClose: () => void; onSave: (data: AccountPayment) => Promise<void>; returnFocus: HTMLElement | null }) {
  const previous = account.payments?.[period];
  const initial = previous?.amountCents ?? account.amountCents;
  const [value, setValue] = useState(initial === null ? '' : amount(initial));
  const [date, setDate] = useState(previous?.paidAt ?? paymentDate(period, account.dueDate));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Errors>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    const amountCents = cents(value);
    const validation: Errors = {};
    if (amountCents === null) validation.amountCents = 'Informe o valor efetivado.';
    if (!date) validation.paidAt = 'Informe a data do pagamento.';
    if (Object.keys(validation).length) { setErrors(validation); return; }
    setBusy(true); setError(''); setErrors({});
    try { await onSave({ amountCents, paidAt: date }); }
    catch (reason) { const details = errorDetails(reason); setError(details.message); setErrors(details.errors); }
    finally { setBusy(false); }
  }

  return <Modal title={previous ? 'Editar valor efetivado' : 'Efetivar valor'} onClose={onClose} busy={busy} returnFocus={returnFocus}>
    <p className="mt-2 text-sm text-muted">{account.label} · {period.slice(5, 7)}/{period.slice(0, 4)}</p>
    {account.amountCents !== null && <p className="mt-2 text-sm text-muted">Valor previsto: R$ {amount(account.amountCents)}. O valor informado abaixo será usado no resumo.</p>}
    <form className="mt-5 space-y-5" noValidate onSubmit={submit}>
      {error && <p role="alert" className="text-sm text-[#a33232]">{error}</p>}
      <div><label htmlFor="payment-amount" className="mb-2 block text-sm font-semibold text-ink">Valor efetivado (R$)</label><MoneyInput data-autofocus id="payment-amount" className="auth-input" placeholder="0,00" value={value} onValueChange={setValue} aria-invalid={errors.amountCents ? true : undefined} aria-describedby={errors.amountCents ? 'payment-amount-error' : undefined} />{errors.amountCents && <p id="payment-amount-error" className="mt-1 text-sm text-[#a33232]">{errors.amountCents}</p>}</div>
      <div><label htmlFor="payment-date" className="mb-2 block text-sm font-semibold text-ink">Data do pagamento</label><input id="payment-date" type="date" className="auth-input" value={date} onChange={(event) => setDate(event.target.value)} aria-invalid={errors.paidAt ? true : undefined} aria-describedby={errors.paidAt ? 'payment-date-error' : undefined} />{errors.paidAt && <p id="payment-date-error" className="mt-1 text-sm text-[#a33232]">{errors.paidAt}</p>}</div>
      <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted" onClick={onClose}>Cancelar</button><button type="submit" disabled={busy} className="min-h-12 rounded-xl bg-brand px-5 text-sm font-bold text-white disabled:opacity-60">{busy ? 'Salvando...' : 'Salvar valor efetivado'}</button></div>
    </form>
  </Modal>;
}
