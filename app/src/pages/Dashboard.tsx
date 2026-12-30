import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, getDashboard } from '../api';
import type { DashboardAccount, DashboardData } from '../api';
import { Icon } from '../components/Icon';
import type { IconName } from '../components/Icon';

const statuses: Record<DashboardAccount['status'], { label: string; icon: IconName; color: string }> = {
  pending: { label: 'Sem vencimento', icon: 'calendar', color: 'bg-page text-muted' },
  paid: { label: 'Pago', icon: 'check', color: 'bg-[#eaf6ef] text-[#146447]' },
  due_today: { label: 'Vence hoje', icon: 'clock', color: 'bg-[#fff1e3] text-[#8a4a11]' },
  due_soon: { label: 'A vencer', icon: 'calendar', color: 'bg-[#edf4f6] text-[#24616b]' },
  overdue: { label: 'Em atraso', icon: 'alert', color: 'bg-[#fbecec] text-[#a33232]' },
};

function currentMonth(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return `${parts.find((part) => part.type === 'year')!.value}-${parts.find((part) => part.type === 'month')!.value}`;
}

function validMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && Number(value.slice(0, 4)) > 0;
}

function statusLabel(account: DashboardAccount, future = false): string {
  if (future && account.status !== 'paid') return account.dueDate ? `Prevista · ${account.dueDate.slice(8, 10)}/${account.dueDate.slice(5, 7)}` : 'Prevista';
  if (account.status !== 'due_soon' || !account.dueDate) return statuses[account.status].label;
  const today = Date.parse(`${currentMonth()}-${new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', day: '2-digit' }).format(new Date())}T00:00:00Z`);
  const days = Math.round((Date.parse(`${account.dueDate}T00:00:00Z`) - today) / 86400000);
  return days === 1 ? 'Vence em 1 dia' : days > 1 ? `Vence em ${days} dias` : statuses[account.status].label;
}

function periodLabel(period: string, short = false): string {
  return new Intl.DateTimeFormat('pt-BR', short ? { month: 'short', timeZone: 'UTC' } : { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${period}-01T12:00:00Z`));
}

function money(amount: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount);
}

function Metric({ title, value, currency, icon, featured = false }: { title: string; value: number; currency: string; icon: IconName; featured?: boolean }) {
  const negative = featured && value < 0;
  return <section className={`min-w-0 rounded-2xl border p-5 sm:p-6 ${negative ? 'border-[#f0c8c8] bg-[#fbecec]' : featured ? 'border-[#cce3d8] bg-[#edf7f1]' : 'border-line bg-white'}`} aria-label={title}>
    <div className="mb-4 flex items-center justify-between gap-3"><h2 className={`text-sm font-semibold ${negative ? 'text-[#a33232]' : 'text-muted'}`}>{title}</h2><span className={`rounded-xl p-2 ${negative ? 'bg-white text-[#a33232]' : featured ? 'bg-white text-brand' : 'bg-page text-brand'}`}><Icon name={icon} /></span></div>
    <p className={`text-2xl font-bold tabular-nums tracking-tight [overflow-wrap:anywhere] sm:text-3xl ${negative ? 'text-[#a33232]' : featured ? 'text-brand' : 'text-ink'}`}>{money(value, currency)}</p>
  </section>;
}

export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [period, setPeriod] = useState(currentMonth);
  const [monthInput, setMonthInput] = useState(period);

  useEffect(() => {
    let active = true;
    setError(null); setUnauthorized(false); setData(null);
    getDashboard(period === currentMonth() ? undefined : period).then(
      (result) => { if (active) setData(result); },
      (reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os dados.');
          setUnauthorized(reason instanceof ApiError && reason.status === 401);
        }
      },
    );
    return () => { active = false; };
  }, [attempt, period]);

  return <>
    <div className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 text-sm font-semibold text-brand">Visão geral</p>
        <h1 className="text-3xl font-bold tracking-tight text-ink">Resumo Familiar</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Olá, família! Um passo de cada vez, vocês cuidam das contas da casa.</p>
      </div>
      <div className="flex flex-wrap items-end gap-3 sm:shrink-0">
        <div className="relative w-full min-w-0 min-[360px]:w-auto">
          <label htmlFor="summary-month" className="mb-1 block text-xs font-semibold text-muted">Mês e ano</label>
          <input id="summary-month" aria-label="Mês do resumo" type="month" lang="pt-BR" min="0001-01" max="9999-12" value={monthInput}
            onChange={(event) => { setMonthInput(event.target.value); if (validMonth(event.target.value)) setPeriod(event.target.value); }}
            onBlur={() => { if (!validMonth(monthInput)) setMonthInput(period); }}
            title={periodLabel(period)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink sm:w-48" />
        </div>
        <Link to="/lancamentos" className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark min-[360px]:w-auto"><Icon name="plus" />Novo lançamento</Link>
      </div>
    </div>
    {error ? <section className="rounded-2xl border border-line bg-white p-6" role="alert">
      <p className="text-sm text-[#a33232]">{error}</p>
      {unauthorized ? <a className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-brand px-4 font-semibold text-white" href="/login">Entrar na sua conta</a>
        : <button className="mt-4 min-h-12 rounded-xl bg-brand px-4 font-semibold text-white" onClick={() => setAttempt((value) => value + 1)} type="button">Tentar novamente</button>}
    </section> : !data ? <p role="status" className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">Carregando informações...</p> : <>
      <div className="mb-4 flex flex-wrap items-center gap-3"><span className="rounded-full bg-[#eaf6ef] px-3 py-1 text-xs font-semibold text-[#146447]">{data.isFuture ? 'Previsão do mês' : 'Valores efetivados'}</span><span className="text-xs text-muted">{data.isFuture ? 'Inclui lançamentos previstos e contas ainda não pagas.' : 'Com base nos seus lançamentos e contas pagas.'}</span></div>
      {data.accounts.some((account) => account.status === 'paid' && account.amount === null) && <p className="mb-4 text-xs text-muted">Algumas contas pagas não têm valor informado e não entram nos totais.</p>}
      <div className="mb-7 grid gap-4 sm:grid-cols-3">
        <Metric title="O que entrou" value={data.income} currency={data.currency} icon="down" />
        <Metric title="O que saiu" value={data.expenses} currency={data.currency} icon="up" />
        <Metric title="Sobra do mês" value={data.balance} currency={data.currency} icon="wallet" featured />
      </div>
      <p className="mb-7 text-sm text-muted">Efetivado: entradas {money(data.effectiveIncome, data.currency)} · saídas {money(data.effectiveExpenses, data.currency)}. Previsto: entradas {money(data.plannedIncome, data.currency)} · saídas {money(data.plannedExpenses, data.currency)}.{!data.isFuture && (data.plannedIncome || data.plannedExpenses) ? ` Sobra prevista: ${money(data.effectiveBalance + data.plannedBalance, data.currency)}.` : ''}</p>
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section aria-labelledby="accounts-heading" className="min-w-0 rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3"><h2 id="accounts-heading" className="text-lg font-bold text-ink">Contas da casa</h2><Link to="/contas" className="inline-flex min-h-12 items-center gap-1 text-sm font-semibold text-brand">Ver todas<Icon name="arrow" className="size-4" /></Link></div>
          {data.accounts.length ? <ul className="divide-y divide-line">
            {data.accounts.map((account) => {
              const status = statuses[account.status];
              return <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-auto"><span className="shrink-0 rounded-xl bg-page p-2 text-brand"><Icon name="bills" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{account.name}</p><p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">{account.category}</p></div></div>
                <div className="ml-auto min-w-0 max-w-full text-right"><p className="text-sm font-bold tabular-nums text-ink [overflow-wrap:anywhere]">{account.amount === null ? 'Não informado' : money(account.amount, data.currency)}</p>{account.status === 'paid' && account.forecastAmount != null && account.forecastAmount !== account.amount && <p className="mt-1 text-xs text-muted">Previsto: {money(account.forecastAmount, data.currency)}</p>}<span className={`mt-1 inline-flex max-w-full items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${status.color}`}><Icon name={status.icon} className="size-3.5 shrink-0" />{statusLabel(account, data.isFuture)}</span></div>
              </li>;
            })}
          </ul> : <p className="text-sm text-muted">Nenhuma conta para este mês.</p>}
        </section>
        <section aria-labelledby="evolution-heading" className="min-w-0 rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3"><div><h2 id="evolution-heading" className="text-lg font-bold text-ink">Evolução mensal</h2><p className="mt-1 text-xs text-muted">{data.isFuture ? 'Meses até o período selecionado' : 'Últimos meses'}</p></div><Link to="/evolucao" className="inline-flex min-h-12 items-center gap-1 text-sm font-semibold text-brand">Ver evolução<Icon name="arrow" className="size-4" /></Link></div>
          {data.evolution.length ? <figure>
            <div className="mb-5 flex flex-wrap gap-4 text-xs text-muted"><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-brand" />Entradas</span><span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-[#2a7b88]" />Saídas</span></div>
            <div aria-hidden="true" className="grid h-36 grid-cols-6 items-end gap-2 border-b border-line sm:gap-3">
              {data.evolution.map((month) => {
                const maximum = Math.max(...data.evolution.flatMap((item) => [item.income, item.expenses]), 1);
                return <div key={month.period} className="flex h-full flex-col justify-end gap-2"><div className="flex h-full items-end justify-center gap-1"><div className="w-3 rounded-t bg-brand sm:w-4" style={{ height: `${month.income / maximum * 100}%` }} /><div className="w-3 rounded-t bg-[#2a7b88] sm:w-4" style={{ height: `${month.expenses / maximum * 100}%` }} /></div><span className="pb-1 text-center text-xs capitalize text-muted">{periodLabel(month.period, true).replace('.', '')}</span></div>;
              })}
            </div>
            <div className="sr-only"><table><caption>Entradas e saídas por mês</caption><thead><tr><th scope="col">Mês</th><th scope="col">Entradas</th><th scope="col">Saídas</th></tr></thead><tbody>{data.evolution.map((month) => <tr key={month.period}><th scope="row">{periodLabel(month.period)}</th><td>{money(month.income, data.currency)}</td><td>{money(month.expenses, data.currency)}</td></tr>)}</tbody></table></div>
          </figure> : <p className="text-sm text-muted">Nenhum lançamento ainda.</p>}
          <p className="mt-5 text-xs leading-5 text-muted">{data.evolution.some((month) => month.income || month.expenses) ? (data.isFuture ? 'Meses futuros incluem valores previstos.' : 'Cada registro ajuda a enxergar o próximo passo.') : data.isFuture ? 'Nenhum lançamento no período exibido.' : 'Nenhum lançamento nos últimos seis meses.'}</p>
        </section>
      </div>
      <p className="mt-7 text-center text-xs leading-5 text-muted">Gratuito para organizar as contas da sua família. Você não precisa conectar sua conta bancária.</p>
    </>}
  </>;
}
