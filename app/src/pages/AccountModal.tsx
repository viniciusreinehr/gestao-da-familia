import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Account, AccountInput, Category } from '../api';
import { Modal } from '../components/OptionModal';
import { Icon } from '../components/Icon';
import { MoneyInput } from '../components/MoneyInput';
import { amount, cents } from '../money';
import { errorDetails } from './auth/Form';
import type { Errors } from './auth/Form';

export function AccountModal({ account, categories, onClose, onSave, onCreateCategory, returnFocus }: { account: Account | null; categories: Category[]; onClose: () => void; onSave: (data: AccountInput) => Promise<void>; onCreateCategory: (label: string) => Promise<Category>; returnFocus: HTMLElement | null }) {
  const [label, setLabel] = useState(account?.label ?? '');
  const [category, setCategory] = useState(account?.category ?? '');
  const [value, setValue] = useState(account?.amountCents ? amount(account.amountCents) : '');
  const [date, setDate] = useState(account?.dueDate ?? '');
  const [paid, setPaid] = useState(account?.paid ?? false);
  const [paidAt, setPaidAt] = useState(account?.paidAt ?? '');
  const [recurring, setRecurring] = useState(account ? account.recurring ?? false : true);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [categoryBusy, setCategoryBusy] = useState(false);
  const categoryInput = useRef<HTMLInputElement>(null);
  const categorySelect = useRef<HTMLSelectElement>(null);
  const wasAdding = useRef(false);

  useEffect(() => {
    if (addingCategory) categoryInput.current?.focus();
    else if (wasAdding.current) categorySelect.current?.focus();
    wasAdding.current = addingCategory;
  }, [addingCategory]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const validation: Errors = {};
    if (!label.trim()) validation.label = 'Informe o nome da conta.';
    if (value.trim() && cents(value) === null) validation.amountCents = 'Informe um valor válido.';
    if (Object.keys(validation).length) { setErrors(validation); return; }
    setBusy(true); setError(''); setErrors({});
    try {
      await onSave({ label: label.trim(), category: category || null, amountCents: value.trim() ? cents(value) : null, dueDate: date || null, paid, recurring, ...(paidAt ? { paidAt } : {}) });
    } catch (reason) {
      const details = errorDetails(reason); setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault();
    if (!categoryName.trim()) { setCategoryError('Informe um nome.'); categoryInput.current?.focus(); return; }
    setCategoryBusy(true); setCategoryError('');
    try {
      const option = await onCreateCategory(categoryName.trim());
      setCategory(option.id); setCategoryName(''); setAddingCategory(false);
    } catch (reason) {
      const details = errorDetails(reason); setCategoryError(details.errors.label ?? details.message);
    } finally { setCategoryBusy(false); }
  }

  return <Modal title={addingCategory ? 'Adicionar categoria' : account ? 'Editar conta' : 'Nova conta'} onClose={() => addingCategory ? setAddingCategory(false) : onClose()} busy={busy || categoryBusy} returnFocus={returnFocus}>
    {addingCategory ? <form className="mt-5 space-y-5" noValidate onSubmit={saveCategory}>
      <div><label htmlFor="account-new-category" className="mb-2 block text-sm font-semibold text-ink">Nome da categoria</label><input ref={categoryInput} data-autofocus id="account-new-category" className="auth-input" maxLength={80} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} aria-invalid={categoryError ? true : undefined} aria-describedby={categoryError ? 'account-new-category-error' : undefined} />{categoryError && <p id="account-new-category-error" role="alert" className="mt-1 text-sm text-[#a33232]">{categoryError}</p>}</div>
      <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={categoryBusy} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted" onClick={() => setAddingCategory(false)}>Voltar à conta</button><button type="submit" disabled={categoryBusy} className="min-h-12 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60">{categoryBusy ? 'Salvando...' : 'Salvar categoria'}</button></div>
    </form> : <form className="mt-5 space-y-5" noValidate onSubmit={submit}>
      {error && <p role="alert" className="text-sm text-[#a33232]">{error}</p>}
      <div><label htmlFor="account-label" className="mb-2 block text-sm font-semibold text-ink">Nome da conta</label><input data-autofocus id="account-label" className="auth-input" maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} aria-invalid={errors.label ? true : undefined} aria-describedby={errors.label ? 'account-label-error' : undefined} />{errors.label && <p id="account-label-error" className="mt-1 text-sm text-[#a33232]">{errors.label}</p>}</div>
      <div><div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="account-category" className="text-sm font-semibold text-ink">Categoria</label><button type="button" aria-label="Adicionar categoria" className="inline-flex min-h-12 items-center gap-1 text-xs font-semibold text-brand underline" onClick={() => { setCategoryError(''); setAddingCategory(true); }}><Icon name="plus" className="size-4" />Adicionar</button></div><select ref={categorySelect} id="account-category" className="auth-input" value={category} onChange={(event) => { if (event.target.value === '__add__') { setCategoryError(''); setAddingCategory(true); } else setCategory(event.target.value); }}><option value="">Sem categoria</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}<option value="__add__">+ Adicionar categoria</option></select>{errors.category && <p className="mt-1 text-sm text-[#a33232]">{errors.category}</p>}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="account-amount" className="mb-2 block text-sm font-semibold text-ink">Valor previsto (R$)</label><MoneyInput id="account-amount" className="auth-input" placeholder="0,00" value={value} onValueChange={setValue} aria-invalid={errors.amountCents ? true : undefined} />{errors.amountCents && <p className="mt-1 text-sm text-[#a33232]">{errors.amountCents}</p>}</div>
        <div><label htmlFor="account-date" className="mb-2 block text-sm font-semibold text-ink">Vencimento</label><input id="account-date" type="date" className="auth-input" value={date} onChange={(event) => setDate(event.target.value)} aria-invalid={errors.dueDate ? true : undefined} />{errors.dueDate && <p className="mt-1 text-sm text-[#a33232]">{errors.dueDate}</p>}</div>
      </div>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm text-muted"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={recurring} onChange={(event) => setRecurring(event.target.checked)} />Repetir todo mês</label>
      <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm text-muted"><input type="checkbox" className="size-5 accent-brand" checked={paid} onChange={(event) => setPaid(event.target.checked)} />Conta paga</label>
      {paid && <div><label htmlFor="account-paid-at" className="mb-2 block text-sm font-semibold text-ink">Data do pagamento</label><input id="account-paid-at" type="date" className="auth-input" value={paidAt} onChange={(event) => setPaidAt(event.target.value)} aria-invalid={errors.paidAt ? true : undefined} />{errors.paidAt && <p className="mt-1 text-sm text-[#a33232]">{errors.paidAt}</p>}<p className="mt-1 text-xs text-muted">Se não informar, será usada a data de hoje.</p></div>}
      <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={busy} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted" onClick={onClose}>Cancelar</button><button type="submit" disabled={busy} className="min-h-12 rounded-xl bg-brand px-5 text-sm font-bold text-white hover:bg-brand-dark disabled:opacity-60">{busy ? 'Salvando...' : 'Salvar conta'}</button></div>
    </form>}
  </Modal>;
}
