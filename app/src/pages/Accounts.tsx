import { useEffect, useRef, useState } from 'react';
import { createAccount, createTransactionOption, deleteAccount, getAccounts, updateAccount } from '../api';
import type { Account, AccountInput, Category } from '../api';
import { Icon } from '../components/Icon';
import { OptionModal } from '../components/OptionModal';
import { amount } from '../money';
import { AccountModal } from './AccountModal';
import { Alert, errorDetails } from './auth/Form';

const statuses = {
  pending: { label: 'Sem vencimento', color: 'bg-page text-muted' },
  paid: { label: 'Pago', color: 'bg-[#eaf6ef] text-[#146447]' },
  due_today: { label: 'Vence hoje', color: 'bg-[#fff1e3] text-[#8a4a11]' },
  due_soon: { label: 'A vencer', color: 'bg-[#edf4f6] text-[#24616b]' },
  overdue: { label: 'Em atraso', color: 'bg-[#fbecec] text-[#a33232]' },
};

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
}

function statusLabel(account: Account): string {
  if (account.status !== 'due_soon' || !account.dueDate) return statuses[account.status].label;
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.parse(`${account.dueDate}T00:00:00Z`) - today) / 86400000);
  return days === 1 ? 'Vence em 1 dia' : days > 1 ? `Vence em ${days} dias` : statuses[account.status].label;
}

export function Accounts() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tab, setTab] = useState<'accounts' | 'categories'>('accounts');
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'overdue' | 'paid'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [editing, setEditing] = useState<Account | null | undefined>(undefined);
  const [categoryModal, setCategoryModal] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true; setLoading(true); setError('');
    getAccounts().then(
      (result) => { if (active) { setAccounts(result.accounts); setCategories(result.categories); setLoading(false); } },
      (reason: unknown) => { if (active) { setError(errorDetails(reason).message); setLoading(false); } },
    );
    return () => { active = false; };
  }, [attempt]);

  function openAccount(account: Account | null, target: HTMLElement) { trigger.current = target; setEditing(account); }

  async function saveAccount(data: AccountInput) {
    const saved = editing ? await updateAccount(editing.id, data) : await createAccount(data);
    setAccounts((previous) => editing ? previous.map((item) => item.id === saved.id ? saved : item) : [...previous, saved]);
    setMessage(editing ? 'Conta atualizada.' : 'Conta cadastrada.');
    setEditing(undefined);
  }

  async function remove(id: string) {
    try {
      await deleteAccount(id);
      setAccounts((previous) => previous.filter((item) => item.id !== id)); setPendingDelete(null); setMessage('Conta excluída.');
    } catch (reason) { setError(errorDetails(reason).message); }
  }

  async function togglePaid(account: Account) {
    try {
      const saved = await updateAccount(account.id, { label: account.label, category: account.category, amountCents: account.amountCents, dueDate: account.dueDate, paid: !account.paid, paidAt: account.paid ? null : undefined });
      setAccounts((previous) => previous.map((item) => item.id === saved.id ? saved : item));
      setMessage(saved.paid ? 'Conta marcada como paga.' : 'Pagamento desfeito.');
    } catch (reason) { setError(errorDetails(reason).message); }
  }

  async function addCategory(label: string): Promise<Category> {
    const option = await createTransactionOption('category', label);
    setCategories((previous) => previous.some((item) => item.id === option.id) ? previous : [...previous, option]);
    return option;
  }

  async function saveCategory(label: string) {
    await addCategory(label);
    setCategoryModal(false); setMessage('Categoria cadastrada.');
  }

  const visible = accounts.filter((item) => item.label.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))
    && (filter === 'all' || (filter === 'upcoming' && (item.status === 'due_today' || item.status === 'due_soon')) || (filter === 'overdue' && item.status === 'overdue') || (filter === 'paid' && item.status === 'paid')));

  return <div>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-sm font-semibold text-brand">Contas da família</p><h1 className="text-3xl font-bold tracking-tight text-ink">Contas e Categorias</h1><p className="mt-2 text-sm text-muted">Organize o que sua família precisa pagar.</p></div><button type="button" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark" onClick={(event) => { if (tab === 'accounts') openAccount(null, event.currentTarget); else { trigger.current = event.currentTarget; setCategoryModal(true); } }}><Icon name="plus" />{tab === 'accounts' ? 'Nova conta' : 'Nova categoria'}</button></div>
    {message && <div className="mb-5"><Alert success>{message}</Alert></div>}
    {error && <div className="mb-5"><Alert>{error}</Alert><button type="button" className="mt-2 min-h-12 font-semibold text-brand underline" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button></div>}
    <div className="mb-6 flex gap-2 border-b border-line" role="group" aria-label="Abas de contas"><button type="button" aria-pressed={tab === 'accounts'} className={`min-h-12 border-b-2 px-4 text-sm font-semibold ${tab === 'accounts' ? 'border-brand text-brand' : 'border-transparent text-muted'}`} onClick={() => setTab('accounts')}>Contas da casa</button><button type="button" aria-pressed={tab === 'categories'} className={`min-h-12 border-b-2 px-4 text-sm font-semibold ${tab === 'categories' ? 'border-brand text-brand' : 'border-transparent text-muted'}`} onClick={() => setTab('categories')}>Categorias</button></div>
    {loading ? <p role="status" className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">Carregando contas...</p> : tab === 'categories' ? <section aria-labelledby="categories-title" className="rounded-2xl border border-line bg-white p-5 sm:p-6"><h2 id="categories-title" className="mb-4 text-lg font-bold text-ink">Categorias da família</h2><ul className="grid gap-3 sm:grid-cols-2">{categories.map((item) => <li key={item.id} className="flex items-center gap-3 rounded-xl border border-line p-4"><span className="rounded-lg bg-page p-2 text-brand"><Icon name="bills" /></span><span className="text-sm font-semibold text-ink">{item.label}</span></li>)}</ul></section> : <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-1 rounded-xl bg-white p-1" role="group" aria-label="Filtrar contas">{([['all', 'Todas'], ['upcoming', 'A vencer'], ['overdue', 'Em atraso'], ['paid', 'Pagas']] as const).map(([key, label]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`min-h-12 rounded-lg px-3 text-sm font-semibold ${filter === key ? 'bg-[#eaf6ef] text-brand' : 'text-muted'}`}>{label}</button>)}</div><label className="w-full sm:w-64"><span className="sr-only">Buscar conta por nome</span><input className="auth-input" placeholder="Buscar conta por nome..." value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
      {!visible.length ? <p className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">{accounts.length ? 'Nenhuma conta encontrada.' : 'Você ainda não tem contas cadastradas.'}</p> : <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div className="hidden grid-cols-[1.4fr_1fr_1fr_1fr_1fr] gap-3 border-b border-line px-6 py-4 text-xs font-semibold text-muted lg:grid"><span>Conta</span><span>Categoria</span><span>Vencimento</span><span>Valor</span><span>Estado</span></div>
        <ul className="divide-y divide-line">{visible.map((item) => <li key={item.id} className="px-5 py-4 sm:px-6">
          <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] lg:items-center">
            <div className="flex items-center gap-3"><span className="rounded-xl bg-page p-2 text-brand"><Icon name="bills" /></span><span className="font-semibold text-ink">{item.label}</span></div>
            <div className="text-sm text-muted"><span className="mr-2 lg:hidden">Categoria:</span>{categories.find((entry) => entry.id === item.category)?.label ?? 'Sem categoria'}</div>
            <div className="text-sm text-muted"><span className="mr-2 lg:hidden">Vencimento:</span>{item.dueDate ? dateLabel(item.dueDate) : 'Não informado'}</div>
            <div className="text-sm font-semibold tabular-nums text-ink">{item.amountCents !== null ? `R$ ${amount(item.amountCents)}` : 'Não informado'}</div>
            <div><span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statuses[item.status].color}`}>{statusLabel(item)}</span></div>
          </div>
          <div className="mt-2 flex flex-wrap justify-end gap-3">
            <button type="button" aria-label={`${item.paid ? 'Desfazer pagamento de' : 'Marcar como paga'} ${item.label}`} className="min-h-12 px-2 text-sm font-semibold text-brand underline" onClick={() => { void togglePaid(item); }}>{item.paid ? 'Desfazer pagamento' : 'Marcar como paga'}</button>
            <button type="button" aria-label={`Editar ${item.label}`} className="min-h-12 px-2 text-sm font-semibold text-brand underline" onClick={(event) => openAccount(item, event.currentTarget)}>Editar</button>
            <button type="button" aria-label={`Excluir ${item.label}`} className="min-h-12 px-2 text-sm font-semibold text-[#a33232] underline" onClick={() => setPendingDelete(item.id)}>Excluir</button>
          </div>
          {pendingDelete === item.id && <div className="mt-2 rounded-xl bg-[#fbecec] p-3 text-sm text-[#a33232]"><p>Excluir esta conta? Os lançamentos vinculados serão mantidos.</p><div className="mt-2 flex gap-4"><button type="button" className="min-h-12 font-bold underline" onClick={() => { void remove(item.id); }}>Excluir conta</button><button type="button" className="min-h-12 font-semibold underline" onClick={() => setPendingDelete(null)}>Cancelar</button></div></div>}
        </li>)}</ul>
      </div>}
    </>}
    <p className="mt-6 text-xs leading-5 text-muted">Você controla o que registra aqui. Contas da casa não são contas bancárias.</p>
    {editing !== undefined && <AccountModal key={editing?.id ?? 'new'} account={editing} categories={categories} onClose={() => setEditing(undefined)} onSave={saveAccount} onCreateCategory={addCategory} returnFocus={trigger.current} />}
    {categoryModal && <OptionModal title="Adicionar categoria" label="Nome da categoria" onClose={() => setCategoryModal(false)} onSave={saveCategory} returnFocus={trigger.current} />}
  </div>;
}
