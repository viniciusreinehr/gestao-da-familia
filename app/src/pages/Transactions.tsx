import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createTransaction, createTransactionOption, getTransactions, updateTransaction } from '../api';
import type { Category, Transaction, TransactionInput } from '../api';
import { Icon } from '../components/Icon';
import { MoneyInput } from '../components/MoneyInput';
import { OptionModal } from '../components/OptionModal';
import { amount, cents } from '../money';
import { Alert, errorDetails } from './auth/Form';
import type { Errors } from './auth/Form';

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function Transactions({ editingId, onCancelEdit, onSaved }: { editingId?: number; onCancelEdit?: () => void; onSaved?: () => void }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [kind, setKind] = useState<TransactionInput['kind']>('expense');
  const [value, setValue] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(today);
  const [accountMode, setAccountMode] = useState('none');
  const [account, setAccount] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [modal, setModal] = useState<'category' | 'account' | null>(null);
  const modalTrigger = useRef<HTMLElement | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true); setListError('');
    getTransactions().then(
      (result) => {
        if (!active) return;
        setCategories(result.categories); setAccounts(result.accounts); setLoading(false);
        if (editingId !== undefined) {
          const item = result.transactions.find((entry) => entry.id === editingId);
          if (item) edit(item, result.accounts);
          else setError('Lançamento não encontrado.');
        }
      },
      (reason: unknown) => { if (active) { setListError(errorDetails(reason).message); setLoading(false); } },
    );
    return () => { active = false; };
  }, [attempt, editingId]);

  function reset() {
    setEditing(null); setValue(''); setDescription(''); setCategory(''); setDate(today()); setAccountMode('none'); setAccount(''); setErrors({}); setError('');
  }

  function edit(item: Transaction, availableAccounts = accounts) {
    setEditing(item.id); setKind(item.kind); setValue(amount(item.amountCents)); setDescription(item.description);
    setCategory(item.category); setDate(item.date); setAccountMode(item.accountId && availableAccounts.some((entry) => entry.id === item.accountId) ? item.accountId : (item.account ? 'manual' : 'none')); setAccount(item.accountId && availableAccounts.some((entry) => entry.id === item.accountId) ? '' : item.account ?? '');
    setErrors({}); setError(''); setMessage('');
    form.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const amountCents = cents(value);
    const validation: Errors = {};
    if (amountCents === null) validation.amountCents = 'Informe um valor válido maior que zero.';
    if (!description.trim()) validation.description = 'Informe uma descrição.';
    if (!category) validation.category = 'Selecione uma categoria.';
    if (!date) validation.date = 'Informe uma data.';
    if (Object.keys(validation).length) { setErrors(validation); setError('Confira os dados do lançamento.'); return; }

    setBusy(true); setError(''); setErrors({}); setMessage('');
    const data: TransactionInput = { kind, amountCents: amountCents!, description, category, date, account: accountMode === 'manual' && account.trim() ? account.trim() : null, accountId: accountMode !== 'none' && accountMode !== 'manual' ? accountMode : null };
    try {
      if (editing === null) await createTransaction(data);
      else await updateTransaction(editing, data);
      setMessage(editing === null ? 'Lançamento salvo.' : 'Lançamento atualizado.');
      reset();
      if (editing !== null) onSaved?.();
    } catch (reason) {
      const details = errorDetails(reason);
      setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  async function saveOption(name: string) {
    if (!modal) return;
    const option = await createTransactionOption(modal, name);
    if (modal === 'category') {
      setCategories((previous) => previous.some((item) => item.id === option.id) ? previous : [...previous, option]);
      setCategory(option.id);
    } else {
      setAccounts((previous) => previous.some((item) => item.id === option.id) ? previous : [...previous, option]);
      setAccountMode(option.id); setAccount('');
    }
    setModal(null);
  }

  function openOption(kind: 'category' | 'account', trigger: HTMLElement) {
    modalTrigger.current = trigger;
    setModal(kind);
  }

  return <div className="mx-auto w-full min-w-0 max-w-3xl">
    <div className="mb-6"><p className="mb-2 text-sm font-semibold text-brand">Contas da família</p><h1 className="text-3xl font-bold tracking-tight text-ink">Lançamento Rápido</h1><p className="mt-2 text-sm text-muted">Registre o que entrou ou saiu da sua casa.</p><Link to="/extrato" className="mt-2 inline-flex min-h-12 items-center text-sm font-semibold text-brand underline">Ver extrato</Link></div>
    {message && <div className="mb-5"><Alert success>{message}</Alert></div>}
    {listError && <div className="mb-5"><Alert>{listError}</Alert><button type="button" className="mt-2 min-h-12 font-semibold text-brand underline" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></div>}
    <form ref={form} noValidate onSubmit={submit} className="w-full min-w-0 scroll-mt-24 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-7">
      <div className="mb-6 flex items-center justify-between"><h2 className="text-lg font-bold text-ink">{editing === null ? 'Novo lançamento' : 'Editar lançamento'}</h2>{editing !== null && <button className="min-h-12 text-sm font-semibold text-brand underline" type="button" onClick={() => { reset(); onCancelEdit?.(); }}>Cancelar edição</button>}</div>
      {error && <div className="mb-5"><Alert>{error}</Alert></div>}
      <div className="mb-5 grid min-w-0 grid-cols-2 gap-2 rounded-xl bg-page p-1" role="group" aria-label="Tipo de lançamento">
        <button type="button" aria-label="O que saiu (Contas/Gastos)" aria-pressed={kind === 'expense'} onClick={() => setKind('expense')} className={`flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold ${kind === 'expense' ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}><Icon name="up" className="hidden size-5 shrink-0 sm:block" /><span className="min-w-0 [overflow-wrap:anywhere]">O que saiu <span className="block text-xs font-medium sm:inline">(Contas/Gastos)</span></span></button>
        <button type="button" aria-label="O que entrou (Receitas/Entradas)" aria-pressed={kind === 'income'} onClick={() => setKind('income')} className={`flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold ${kind === 'income' ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}><Icon name="down" className="hidden size-5 shrink-0 sm:block" /><span className="min-w-0 [overflow-wrap:anywhere]">O que entrou <span className="block text-xs font-medium sm:inline">(Receitas/Entradas)</span></span></button>
      </div>
      <div className="mb-5">
        <label htmlFor="amount" className="mb-2 block text-sm font-semibold text-ink">Valor</label>
        <div className={`flex min-h-12 items-center gap-3 rounded-xl border bg-white px-4 ${errors.amountCents ? 'border-[#a33232]' : 'border-line'}`}><span aria-hidden="true" className="shrink-0 text-lg font-semibold text-muted">R$</span><span id="amount-currency" className="sr-only">Valor em reais.</span><MoneyInput id="amount" className="min-w-0 flex-1 bg-transparent py-3 text-xl font-bold tabular-nums text-ink outline-offset-2" placeholder="0,00" value={value} onValueChange={setValue} aria-invalid={errors.amountCents ? true : undefined} aria-describedby={errors.amountCents ? 'amount-currency amount-error' : 'amount-currency'} /></div>
        {errors.amountCents && <p id="amount-error" className="mt-1 text-sm text-[#a33232]">{errors.amountCents}</p>}
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        <div className="min-w-0 sm:col-span-2"><label htmlFor="description" className="mb-2 block text-sm font-semibold text-ink">Descrição</label><input id="description" className="auth-input" placeholder="Ex.: Mercado da semana" maxLength={120} value={description} onChange={(event) => setDescription(event.target.value)} aria-invalid={errors.description ? true : undefined} aria-describedby={errors.description ? 'description-error' : undefined} />{errors.description && <p id="description-error" className="mt-1 text-sm text-[#a33232]">{errors.description}</p>}</div>
        <div className="min-w-0"><div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="category" className="text-sm font-semibold text-ink">Categoria</label><button type="button" aria-label="Adicionar categoria" className="inline-flex min-h-12 shrink-0 items-center gap-1 text-xs font-semibold text-brand underline" onClick={(event) => openOption('category', event.currentTarget)}><Icon name="plus" className="size-4" />Adicionar</button></div><select id="category" className="auth-input" value={category} onChange={(event) => { if (event.target.value === '__add__') openOption('category', event.currentTarget); else setCategory(event.target.value); }} disabled={loading} aria-invalid={errors.category ? true : undefined} aria-describedby={errors.category ? 'category-error' : undefined}><option value="">Selecione uma categoria</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}<option value="__add__">+ Adicionar categoria</option></select>{errors.category && <p id="category-error" className="mt-1 text-sm text-[#a33232]">{errors.category}</p>}</div>
        <div className="min-w-0"><label htmlFor="date" className="mb-2 flex min-h-12 items-center text-sm font-semibold text-ink">Data</label><input id="date" type="date" className="auth-input" value={date} onChange={(event) => setDate(event.target.value)} aria-invalid={errors.date ? true : undefined} aria-describedby={errors.date ? 'date-error' : undefined} />{errors.date && <p id="date-error" className="mt-1 text-sm text-[#a33232]">{errors.date}</p>}</div>
        <div className="min-w-0 sm:col-span-2"><div className="mb-2 flex items-center justify-between gap-2"><label htmlFor="accountMode" className="text-sm font-semibold text-ink">Contas da casa <span className="font-normal text-muted">(opcional)</span></label><button type="button" aria-label="Adicionar conta" className="inline-flex min-h-12 shrink-0 items-center gap-1 text-xs font-semibold text-brand underline" onClick={(event) => openOption('account', event.currentTarget)}><Icon name="plus" className="size-4" />Adicionar</button></div><select id="accountMode" className="auth-input" value={accountMode} onChange={(event) => { if (event.target.value === '__add__') openOption('account', event.currentTarget); else setAccountMode(event.target.value); }} disabled={loading} aria-invalid={errors.accountId ? true : undefined} aria-describedby={errors.accountId ? 'account-id-error' : undefined}><option value="none">Nenhuma conta vinculada</option>{accounts.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}<option value="manual">Informar conta manualmente</option><option value="__add__">+ Adicionar conta</option></select>{errors.accountId && <p id="account-id-error" className="mt-1 text-sm text-[#a33232]">{errors.accountId}</p>}{accountMode === 'manual' && <div className="mt-3"><label htmlFor="account" className="mb-2 block text-sm font-semibold text-ink">Nome da conta</label><input id="account" className="auth-input" maxLength={80} placeholder="Ex.: Aluguel" value={account} onChange={(event) => setAccount(event.target.value)} aria-invalid={errors.account ? true : undefined} aria-describedby={errors.account ? 'account-error' : undefined} />{errors.account && <p id="account-error" className="mt-1 text-sm text-[#a33232]">{errors.account}</p>}</div>}</div>
      </div>
      <p className="my-5 text-xs leading-5 text-muted">Você não precisa conectar sua conta bancária. Você controla o que registra aqui.</p>
      <button className="auth-button" type="submit" disabled={busy || loading || (editingId !== undefined && editing === null)}>{busy ? 'Salvando...' : editing === null ? 'Salvar lançamento' : 'Salvar alterações'}</button>
    </form>
    {modal && <OptionModal key={modal} title={modal === 'category' ? 'Adicionar categoria' : 'Adicionar conta'} label={modal === 'category' ? 'Nome da categoria' : 'Nome da conta'} onClose={() => setModal(null)} onSave={saveOption} returnFocus={modalTrigger.current} />}
  </div>;
}
