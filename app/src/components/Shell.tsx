import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Icon } from './Icon';
import type { IconName } from './Icon';

const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/dashboard', label: 'Resumo', icon: 'home' },
  { to: '/lancamentos', label: 'Lançar', icon: 'plus' },
  { to: '/extrato', label: 'Extrato', icon: 'statement' },
  { to: '/contas', label: 'Contas', icon: 'bills' },
  { to: '/evolucao', label: 'Evolução', icon: 'trend' },
];

export function Shell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const title = pathname === '/dashboard' ? 'Resumo Familiar' : links.find((link) => link.to === pathname)?.label ?? 'Rumo da Casa';

  async function leave() {
    setBusy(true); setError('');
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível sair.');
    } finally { setBusy(false); }
  }

  return <div className="grid h-screen w-full min-w-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-page supports-[height:100dvh]:h-dvh lg:block lg:h-auto lg:overflow-visible">
    <a href="#conteudo" className="sr-only z-50 rounded-lg bg-brand p-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Pular para o conteúdo</a>
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white px-5 py-7 lg:flex">
      <Link to="/dashboard" className="mb-10 flex min-h-12 items-center px-2" aria-label="Rumo da Casa, resumo">
        <img src="/brand/logo-horizontal.svg" alt="" aria-hidden="true" className="h-11 w-44" />
      </Link>
      <nav aria-label="Menu principal" className="space-y-2">
        {links.map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold ${isActive ? 'bg-[#eaf6ef] text-brand' : 'text-muted hover:bg-page hover:text-ink'}`}>
          <Icon name={link.icon} />{link.label}
        </NavLink>)}
      </nav>
      <div className="mt-auto border-t border-line px-2 pt-5 text-xs leading-5 text-muted">Gratuito e sem vínculo bancário.</div>
    </aside>
    <div className="flex min-h-0 min-w-0 flex-col lg:ml-64 lg:block">
      <header className="sticky top-0 z-20 shrink-0 border-b border-line bg-white">
        <div className="mx-auto flex min-h-20 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/dashboard" className="flex size-10 shrink-0 items-center justify-center rounded-xl lg:hidden" aria-label="Rumo da Casa, resumo">
              <img src="/brand/symbol.svg" alt="" aria-hidden="true" className="size-10" />
            </Link>
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{title}</p><p className="hidden text-xs text-muted sm:block">Finanças em família</p></div>
          </div>
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            {user && <div className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-[#eaf6ef] text-sm font-bold text-brand sm:flex">{Array.from(user.name.trim())[0]?.toUpperCase()}</span><span className="max-w-20 truncate text-sm font-semibold text-ink min-[400px]:max-w-32 sm:max-w-48" title={user.name}>{user.name}</span></div>}
            <button type="button" disabled={busy} onClick={() => { void leave(); }} className="flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-page disabled:opacity-60" aria-label="Sair">
              <Icon name="logout" /><span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mx-auto max-w-[1200px] px-4 pb-3 text-sm text-[#a33232] sm:px-8">{error}</p>}
      </header>
      <main id="conteudo" className="mx-auto min-h-0 w-full min-w-0 max-w-[1200px] flex-1 overflow-y-auto overscroll-y-contain px-4 pb-6 pt-7 sm:px-8 sm:pt-9 lg:overflow-visible lg:pb-10">{children}</main>
    </div>
    <nav aria-label="Menu móvel" className="relative z-30 grid w-full min-w-0 grid-cols-5 border-t border-line bg-white px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_12px_rgba(30,36,43,0.08)] lg:hidden">
      {links.map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold ${isActive ? 'bg-[#eaf6ef] text-brand' : 'text-muted'}`}>
        <Icon name={link.icon} /><span>{link.label}</span>
      </NavLink>)}
    </nav>
  </div>;
}
