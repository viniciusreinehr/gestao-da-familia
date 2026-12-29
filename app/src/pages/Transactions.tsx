import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createTransaction, deleteTransaction, getTransactions, restoreTransaction, updateTransaction } from '../api';
import type { Category, Transaction, TransactionInput } from '../api';
import { Icon } from '../components/Icon';
import { Alert, errorDetails } from './auth/Form';
import type { Errors } from './auth/Form';

function today(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function cents(value: string): number | null {
  let text = value.trim().replace(/^R\$\s*/, '');
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(text)) text = text.replaceAll('.', '').replace(',', '.');
  else if (/^\d+(?:[.,]\d{1,2})?$/.test(text)) text = text.replace(',', '.');
  else return null;
  const [whole, fraction = ''] = text.split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(result) && result > 0 && result <= 999999999 ? result : null;
}

function amount(value: number): string {
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value / 100);
}

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
}

export function Transactions() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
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
  const [filter, setFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [undo, setUndo] = useState<number | null>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true); setListError('');
    getTransactions().then(
      (result) => { if (active) { setItems(result.transactions); setCategories(result.categories); setLoading(false); } },
      (reason: unknown) => { if (active) { setListError(errorDetails(reason).message); setLoading(false); } },
    );
    return () => { active = false; };
  }, [attempt]);

  function reset() {
    setEditing(null); setValue(''); setDescription(''); setCategory(''); setDate(today()); setAccountMode('none'); setAccount(''); setErrors({}); setError('');
  }

  function edit(item: Transaction) {
    setEditing(item.id); setKind(item.kind); setValue(amount(item.amountCents)); setDescription(item.description);
    setCategory(item.category); setDate(item.date); setAccountMode(item.account ? 'manual' : 'none'); setAccount(item.account ?? '');
    setErrors({}); setError(''); setMessage(''); setPendingDelete(null);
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
    const data: TransactionInput = { kind, amountCents: amountCents!, description, category, date, account: accountMode === 'manual' && account.trim() ? account.trim() : null };
    try {
      const saved = editing === null ? await createTransaction(data) : await updateTransaction(editing, data);
      setItems((previous) => editing === null ? [saved, ...previous] : previous.map((item) => item.id === saved.id ? saved : item));
      setMessage(editing === null ? 'Lançamento salvo.' : 'Lançamento atualizado.');
      setUndo(null); reset();
    } catch (reason) {
      const details = errorDetails(reason);
      setError(details.message); setErrors(details.errors);
    } finally { setBusy(false); }
  }

  async function remove(id: number) {
    setDeleting(id); setListError('');
    try {
      await deleteTransaction(id);
      setItems((previous) => previous.filter((item) => item.id !== id));
      setPendingDelete(null); setUndo(id); setMessage('Lançamento excluído.');
      if (editing === id) reset();
    } catch (reason) { setListError(errorDetails(reason).message); }
    finally { setDeleting(null); }
  }

  async function restore() {
    if (undo === null) return;
    setListError('');
    try {
      const restored = await restoreTransaction(undo);
      setItems((previous) => [restored, ...previous]); setUndo(null); setMessage('Lançamento restaurado.');
    } catch (reason) { setListError(errorDetails(reason).message); }
  }

  const visible = items.filter((item) => filter === 'all' || item.kind === filter);

  return <div className="mx-auto max-w-3xl">
    <div className="mb-6"><p className="mb-2 text-sm font-semibold text-brand">Contas da família</p><h1 className="text-3xl font-bold tracking-tight text-ink">Lançamento Rápido</h1><p className="mt-2 text-sm text-muted">Registre o que entrou ou saiu da sua casa.</p></div>
    {message && <div className="mb-5"><Alert success>{message}{undo !== null && <button className="ml-3 min-h-8 font-bold underline" type="button" onClick={() => { void restore(); }}>Desfazer</button>}</Alert></div>}
    <form ref={form} noValidate onSubmit={submit} className="scroll-mt-24 rounded-2xl border border-line bg-white p-5 shadow-sm sm:p-7">
      <div className="mb-6 flex items-center justify-between"><h2 className="text-lg font-bold text-ink">{editing === null ? 'Novo lançamento' : 'Editar lançamento'}</h2>{editing !== null && <button className="min-h-12 text-sm font-semibold text-brand underline" type="button" onClick={reset}>Cancelar edição</button>}</div>
      {error && <div className="mb-5"><Alert>{error}</Alert></div>}
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-page p-1" role="group" aria-label="Tipo de lançamento">
        <button type="button" aria-pressed={kind === 'expense'} onClick={() => setKind('expense')} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm font-semibold ${kind === 'expense' ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}><Icon name="up" />O que saiu</button>
        <button type="button" aria-pressed={kind === 'income'} onClick={() => setKind('income')} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg text-sm font-semibold ${kind === 'income' ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}><Icon name="down" />O que entrou</button>
      </div>
      <div className="mb-5">
        <label htmlFor="amount" className="mb-2 block text-sm font-semibold text-ink">Valor</label>
        <div className="relative"><span aria-hidden="true" className="pointer-events-none absolute left-4 top-3 text-lg font-semibold text-muted">R$</span><input id="amount" inputMode="decimal" className="auth-input pl-12 text-xl font-bold tabular-nums" placeholder="0,00" value={value} onChange={(event) => setValue(event.target.value)} aria-invalid={errors.amountCents ? true : undefined} aria-describedby={errors.amountCents ? 'amount-error' : undefined} /></div>
        {errors.amountCents && <p id="amount-error" className="mt-1 text-sm text-[#a33232]">{errors.amountCents}</p>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2"><label htmlFor="description" className="mb-2 block text-sm font-semibold text-ink">Descrição</label><input id="description" className="auth-input" placeholder="Ex.: Mercado da semana" maxLength={120} value={description} onChange={(event) => setDescription(event.target.value)} aria-invalid={errors.description ? true : undefined} aria-describedby={errors.description ? 'description-error' : undefined} />{errors.description && <p id="description-error" className="mt-1 text-sm text-[#a33232]">{errors.description}</p>}</div>
        <div><label htmlFor="category" className="mb-2 block text-sm font-semibold text-ink">Categoria</label><select id="category" className="auth-input" value={category} onChange={(event) => setCategory(event.target.value)} disabled={loading || !categories.length} aria-invalid={errors.category ? true : undefined} aria-describedby={errors.category ? 'category-error' : undefined}><option value="">Selecione uma categoria</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>{errors.category && <p id="category-error" className="mt-1 text-sm text-[#a33232]">{errors.category}</p>}</div>
        <div><label htmlFor="date" className="mb-2 block text-sm font-semibold text-ink">Data</label><input id="date" type="date" className="auth-input" value={date} onChange={(event) => setDate(event.target.value)} aria-invalid={errors.date ? true : undefined} aria-describedby={errors.date ? 'date-error' : undefined} />{errors.date && <p id="date-error" className="mt-1 text-sm text-[#a33232]">{errors.date}</p>}</div>
        <div className="sm:col-span-2"><label htmlFor="accountMode" className="mb-2 block text-sm font-semibold text-ink">Contas da casa <span className="font-normal text-muted">(opcional)</span></label><select id="accountMode" className="auth-input" value={accountMode} onChange={(event) => setAccountMode(event.target.value)}><option value="none">Nenhuma conta vinculada</option><option value="manual">Informar conta manualmente</option></select>{accountMode === 'manual' && <div className="mt-3"><label htmlFor="account" className="mb-2 block text-sm font-semibold text-ink">Nome da conta</label><input id="account" className="auth-input" maxLength={80} placeholder="Ex.: Aluguel" value={account} onChange={(event) => setAccount(event.target.value)} aria-invalid={errors.account ? true : undefined} aria-describedby={errors.account ? 'account-error' : undefined} />{errors.account && <p id="account-error" className="mt-1 text-sm text-[#a33232]">{errors.account}</p>}</div>}</div>
      </div>
      <p className="my-5 text-xs leading-5 text-muted">Você não precisa conectar sua conta bancária. Você controla o que registra aqui.</p>
      <button className="auth-button" type="submit" disabled={busy || loading}>{busy ? 'Salvando...' : editing === null ? 'Salvar lançamento' : 'Salvar alterações'}</button>
    </form>
    <section className="mt-8" aria-labelledby="transactions-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 id="transactions-heading" className="text-lg font-bold text-ink">Seus lançamentos</h2><div className="flex gap-1 rounded-xl bg-white p-1" role="group" aria-label="Filtrar lançamentos">{([['all', 'Todos'], ['income', 'Entradas'], ['expense', 'Saídas']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`min-h-12 rounded-lg px-3 text-sm font-semibold ${filter === key ? 'bg-[#eaf6ef] text-brand' : 'text-muted'}`}>{label}</button>)}</div></div>
      {listError && <div className="mb-4"><Alert>{listError}</Alert><button type="button" className="mt-2 min-h-12 font-semibold text-brand underline" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></div>}
      {loading ? <p role="status" className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">Carregando lançamentos...</p> : !visible.length ? <p className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">{items.length ? 'Nenhum lançamento neste filtro.' : 'Nenhum lançamento ainda. Comece pelo que entrou ou saiu.'}</p> : <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-5">
        {visible.map((item) => <li key={item.id} className="py-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className={`rounded-xl p-2 ${item.kind === 'income' ? 'bg-[#eaf6ef] text-[#146447]' : 'bg-page text-brand'}`}><Icon name={item.kind === 'income' ? 'down' : 'up'} /></span><div><p className="break-words text-sm font-semibold text-ink">{item.description}</p><p className="mt-1 text-xs text-muted">{categories.find((entry) => entry.id === item.category)?.label ?? item.category} · {dateLabel(item.date)}{item.account ? ` · ${item.account}` : ''}</p></div></div><p className={`text-sm font-bold tabular-nums ${item.kind === 'income' ? 'text-[#146447]' : 'text-ink'}`}>{item.kind === 'expense' ? '− ' : '+ '}R$ {amount(item.amountCents)}</p></div>
          <div className="mt-2 flex flex-wrap justify-end gap-3"><button type="button" aria-label={`Editar ${item.description}`} className="min-h-12 px-2 text-sm font-semibold text-brand underline" onClick={() => edit(item)}>Editar</button><button type="button" aria-label={`Excluir ${item.description}`} className="min-h-12 px-2 text-sm font-semibold text-[#a33232] underline" onClick={() => setPendingDelete(item.id)}>Excluir</button></div>
          {pendingDelete === item.id && <div className="mt-2 rounded-xl bg-[#fbecec] p-3 text-sm text-[#a33232]"><p>Deseja excluir este lançamento?</p><div className="mt-2 flex gap-4"><button type="button" disabled={deleting === item.id} className="min-h-12 font-bold underline" onClick={() => { void remove(item.id); }}>{deleting === item.id ? 'Excluindo...' : 'Excluir lançamento'}</button><button type="button" className="min-h-12 font-semibold underline" onClick={() => setPendingDelete(null)}>Cancelar</button></div></div>}
        </li>)}
      </ul>}
    </section>
  </div>;
}
