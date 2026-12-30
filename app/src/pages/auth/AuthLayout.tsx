import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';

const trustItems: { icon: IconName; label: string }[] = [
  { icon: 'check', label: 'Gratuito, sem mensalidade.' },
  { icon: 'lock', label: 'Dados financeiros criptografados.' },
  { icon: 'user', label: 'Cada pessoa só vê seus próprios dados.' },
];

export function AuthLayout({ children, title, showTrust = false }: { children: ReactNode; title: string; showTrust?: boolean }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
      <aside className="flex flex-col justify-between bg-[#edf4f0] px-6 py-5 sm:py-7 lg:px-12 lg:py-12">
        <Link to="/login" className="mx-auto flex min-h-12 w-60 max-w-full items-center justify-center sm:w-72 lg:w-80 xl:w-96" aria-label="Rumo da Casa, entrar">
          <img src="/brand/logo.svg" alt="" aria-hidden="true" width={520} height={280} fetchPriority="high" className="h-auto w-full" />
        </Link>
        <div className={showTrust ? 'mx-auto mt-5 w-full max-w-sm lg:mx-0 lg:mt-0 lg:py-16' : 'hidden max-w-sm py-16 lg:block'}>
          <div className="hidden lg:block">
            <p className="mb-5 text-sm font-semibold text-brand">Finanças em família</p>
            <h2 className="text-4xl font-bold leading-tight text-ink">{title}</h2>
            <p className="mt-5 text-base leading-7 text-muted">Gratuito para organizar as contas da sua família. Sem precisar conectar sua conta bancária.</p>
          </div>
          {showTrust && <ul aria-label="Gratuidade e privacidade" className="mx-auto w-fit max-w-full space-y-2 lg:mx-0 lg:mt-6">
            {trustItems.map((item) => <li key={item.icon} className="flex items-start gap-2 text-sm font-medium leading-5 text-brand-dark">
              <Icon name={item.icon} className="mt-0.5 size-4 shrink-0 text-brand" />
              <span>{item.label}</span>
            </li>)}
          </ul>}
        </div>
        <p className="hidden text-sm text-muted lg:block">Seus lançamentos são feitos por você.</p>
      </aside>
      <div className="flex items-start justify-center px-4 py-6 sm:px-8 lg:items-center lg:px-12 lg:py-12">
        <div className="w-full max-w-md">
          {children}
          <p className="mt-6 text-center text-sm text-muted lg:hidden">Seus lançamentos são feitos por você.</p>
        </div>
      </div>
    </main>
  );
}
