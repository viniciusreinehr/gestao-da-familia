import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Icon } from './Icon';
import type { IconName } from './Icon';

const links: { to: string; label: string; icon: IconName }[] = [
  { to: '/dashboard', label: 'Resumo', icon: 'home' },
  { to: '/lancamentos', label: 'Lançar', icon: 'plus' },
  { to: '/contas', label: 'Contas', icon: 'bills' },
  { to: '/evolucao', label: 'Evolução', icon: 'trend' },
];

export function Shell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const title = pathname === '/dashboard' ? 'Resumo Familiar' : links.find((link) => link.to === pathname)?.label ?? 'Gestão da Família';

  async function leave() {
    setBusy(true); setError('');
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível sair.');
    } finally { setBusy(false); }
  }

  return <div className="min-h-screen bg-page">
    <a href="#conteudo" className="sr-only z-50 rounded-lg bg-brand p-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Pular para o conteúdo</a>
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white px-5 py-7 lg:flex">
      <Link to="/dashboard" className="mb-10 flex min-h-12 items-center gap-3 px-2" aria-label="Gestão da Família, resumo">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">F</span>
        <span className="text-sm font-bold text-ink">Gestão da Família</span>
      </Link>
      <nav aria-label="Menu principal" className="space-y-2">
        {links.map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold ${isActive ? 'bg-[#eaf6ef] text-brand' : 'text-muted hover:bg-page hover:text-ink'}`}>
          <Icon name={link.icon} />{link.label}
        </NavLink>)}
      </nav>
      <div className="mt-auto border-t border-line px-2 pt-5 text-xs leading-5 text-muted">Gratuito e sem vínculo bancário.</div>
    </aside>
    <div className="lg:ml-64">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex min-h-20 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/dashboard" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand font-bold text-white lg:hidden" aria-label="Gestão da Família, resumo">F</Link>
            <div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{title}</p><p className="hidden text-xs text-muted sm:block">Finanças em família</p></div>
          </div>
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            {user && <div className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-[#eaf6ef] text-sm font-bold text-brand sm:flex">{Array.from(user.name.trim())[0]?.toUpperCase()}</span><span className="max-w-32 truncate text-sm font-semibold text-ink sm:max-w-48" title={user.name}>{user.name}</span></div>}
            <button type="button" disabled={busy} onClick={() => { void leave(); }} className="flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-page disabled:opacity-60" aria-label="Sair">
              <Icon name="logout" /><span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mx-auto max-w-[1200px] px-4 pb-3 text-sm text-[#a33232] sm:px-8">{error}</p>}
      </header>
      <main id="conteudo" className="mx-auto max-w-[1200px] px-4 pb-28 pt-7 sm:px-8 sm:pt-9 lg:pb-10">{children}</main>
    </div>
    <nav aria-label="Menu móvel" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 lg:hidden">
      {links.map((link) => <NavLink key={link.to} to={link.to} className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-semibold ${isActive ? 'bg-[#eaf6ef] text-brand' : 'text-muted'}`}>
        <Icon name={link.icon} /><span>{link.label}</span>
      </NavLink>)}
    </nav>
  </div>;
}
