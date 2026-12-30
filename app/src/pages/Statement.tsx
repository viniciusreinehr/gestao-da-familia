import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteTransaction, getAccounts, getTransactions, restoreTransaction } from '../api';
import type { Account, Category, Transaction } from '../api';
import { Icon } from '../components/Icon';
import { amount } from '../money';
import { Alert, errorDetails } from './auth/Form';

interface Entry {
  id: string;
  source: 'quick' | 'account';
  kind: 'income' | 'expense';
  date: string | null;
  description: string;
  detail: string;
  amount: number | null;
  transaction?: Transaction;
}

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
}

export function Statement() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountNames, setAccountNames] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [source, setSource] = useState<'all' | 'quick' | 'account'>('all');
  const [kind, setKind] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<number | null>(null);
  const [undo, setUndo] = useState<number | null>(null);

  useEffect(() => {
    let active = true; setLoading(true); setError('');
    Promise.all([getTransactions(), getAccounts()]).then(
      ([quick, managed]) => {
        if (!active) return;
        setTransactions(quick.transactions); setCategories(quick.categories); setAccountNames(quick.accounts); setAccounts(managed.accounts); setLoading(false);
      },
      (reason: unknown) => { if (active) { setError(errorDetails(reason).message); setLoading(false); } },
    );
    return () => { active = false; };
  }, [attempt]);

  async function remove(id: number) {
    try {
      await deleteTransaction(id);
      setTransactions((previous) => previous.filter((item) => item.id !== id)); setPendingDelete(null); setUndo(id); setMessage('Lançamento excluído.');
    } catch (reason) { setError(errorDetails(reason).message); }
  }

  async function restore() {
    if (undo === null) return;
    try {
      const restored = await restoreTransaction(undo);
      setTransactions((previous) => [restored, ...previous]); setUndo(null); setMessage('Lançamento restaurado.');
    } catch (reason) { setError(errorDetails(reason).message); }
  }

  const entries: Entry[] = [
    ...transactions.map((item): Entry => ({
      id: `quick-${item.id}`, source: 'quick', kind: item.kind, date: item.date, description: item.description, amount: item.amountCents, transaction: item,
      detail: [categories.find((entry) => entry.id === item.category)?.label, (item.accountId ? accountNames.find((entry) => entry.id === item.accountId)?.label : undefined) ?? item.account].filter(Boolean).join(' · '),
    })),
    ...accounts.flatMap((item): Entry[] => {
      const payments = item.payments && Object.keys(item.payments).length ? Object.entries(item.payments) : item.paid ? [[item.paidAt?.slice(0, 7) ?? item.dueDate?.slice(0, 7) ?? '', { amountCents: item.amountCents, paidAt: item.paidAt ?? null }]] as const : [];
      return payments.map(([period, payment]) => ({
        id: `account-${item.id}-${period}`, source: 'account', kind: 'expense', date: payment.paidAt ?? item.dueDate, description: item.label, amount: payment.amountCents,
        detail: [categories.find((entry) => entry.id === item.category)?.label, 'Conta efetivada', period ? `${period.slice(5, 7)}/${period.slice(0, 4)}` : ''].filter(Boolean).join(' · '),
      }));
    }),
  ].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.id.localeCompare(b.id));

  const visible = entries.filter((item) => (source === 'all' || item.source === source) && (kind === 'all' || item.kind === kind)
    && `${item.description} ${item.detail}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));

  return <div>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-sm font-semibold text-brand">Movimentações da família</p><h1 className="text-3xl font-bold tracking-tight text-ink">Extrato</h1><p className="mt-2 text-sm text-muted">Consulte os lançamentos rápidos e as contas efetivadas.</p></div><Link to="/lancamentos" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark"><Icon name="plus" />Novo lançamento</Link></div>
    {message && <div className="mb-5"><Alert success>{message}{undo !== null && <button className="ml-3 min-h-8 font-bold underline" type="button" onClick={() => { void restore(); }}>Desfazer</button>}</Alert></div>}
    {error && <div className="mb-5"><Alert>{error}</Alert><button type="button" className="mt-2 min-h-12 font-semibold text-brand underline" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></div>}
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1 rounded-xl bg-white p-1" role="group" aria-label="Origem do extrato">{([['all', 'Todos'], ['quick', 'Lançamentos rápidos'], ['account', 'Contas efetivadas']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={source === key} onClick={() => setSource(key)} className={`min-h-12 rounded-lg px-3 text-sm font-semibold ${source === key ? 'bg-[#eaf6ef] text-brand' : 'text-muted'}`}>{label}</button>)}</div>
      <label className="w-full sm:w-64"><span className="sr-only">Buscar no extrato</span><input className="auth-input" placeholder="Buscar no extrato..." value={search} onChange={(event) => setSearch(event.target.value)} /></label>
    </div>
    <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label="Tipo de movimentação">{([['all', 'Todos os tipos'], ['income', 'Entradas'], ['expense', 'Saídas']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={kind === key} onClick={() => setKind(key)} className={`min-h-12 rounded-lg px-3 text-sm font-semibold ${kind === key ? 'bg-white text-brand' : 'text-muted'}`}>{label}</button>)}</div>
    {loading ? <p role="status" className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">Carregando extrato...</p> : !visible.length ? <p className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">Nenhuma movimentação encontrada.</p> : <ul className="divide-y divide-line rounded-2xl border border-line bg-white px-5 sm:px-6">
      {visible.map((item) => <li key={item.id} className="py-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto"><span className={`shrink-0 rounded-xl p-2 ${item.kind === 'income' ? 'bg-[#eaf6ef] text-[#146447]' : 'bg-page text-brand'}`}><Icon name={item.source === 'account' ? 'bills' : item.kind === 'income' ? 'down' : 'up'} /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{item.description}</p><p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">{item.source === 'quick' ? 'Lançamento rápido' : 'Conta efetivada'} · {item.date ? dateLabel(item.date) : 'Data não informada'}{item.detail ? ` · ${item.detail}` : ''}</p></div></div><p className={`ml-auto min-w-0 max-w-full text-sm font-bold tabular-nums [overflow-wrap:anywhere] ${item.kind === 'income' ? 'text-[#146447]' : 'text-ink'}`}>{item.amount === null ? 'Valor não informado' : `${item.kind === 'expense' ? '− ' : '+ '}R$ ${amount(item.amount)}`}</p></div>
        {item.transaction && <div className="mt-2 flex flex-wrap justify-end gap-3"><Link to={`/lancamentos?editar=${item.transaction.id}`} className="min-h-12 px-2 py-3 text-sm font-semibold text-brand underline" aria-label={`Editar ${item.description}`}>Editar</Link><button type="button" aria-label={`Excluir ${item.description}`} className="min-h-12 px-2 text-sm font-semibold text-[#a33232] underline" onClick={() => setPendingDelete(item.transaction!.id)}>Excluir</button></div>}
        {item.source === 'account' && <div className="mt-2 flex justify-end"><Link to="/contas" className="min-h-12 px-2 py-3 text-sm font-semibold text-brand underline">Ver conta</Link></div>}
        {item.transaction && pendingDelete === item.transaction.id && <div className="mt-2 rounded-xl bg-[#fbecec] p-3 text-sm text-[#a33232]"><p>Deseja excluir este lançamento?</p><div className="mt-2 flex gap-4"><button type="button" className="min-h-12 font-bold underline" onClick={() => { void remove(item.transaction!.id); }}>Excluir lançamento</button><button type="button" className="min-h-12 font-semibold underline" onClick={() => setPendingDelete(null)}>Cancelar</button></div></div>}
      </li>)}
    </ul>}
  </div>;
}
