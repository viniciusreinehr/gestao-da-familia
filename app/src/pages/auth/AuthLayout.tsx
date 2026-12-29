import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export function AuthLayout({ children, title }: { children: ReactNode; title: string }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(320px,0.85fr)_minmax(0,1.15fr)]">
      <aside className="flex flex-col justify-between bg-[#edf4f0] px-6 py-8 lg:px-12 lg:py-12">
        <Link to="/login" className="inline-flex min-h-12 w-fit items-center gap-3" aria-label="Gestão da Família, entrar">
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">F</span>
          <span className="font-bold text-ink">Gestão da Família</span>
        </Link>
        <div className="hidden max-w-sm py-16 lg:block">
          <p className="mb-5 text-sm font-semibold text-brand">Finanças em família</p>
          <h2 className="text-4xl font-bold leading-tight text-ink">{title}</h2>
          <p className="mt-5 text-base leading-7 text-muted">Gratuito para organizar as contas da sua família. Sem precisar conectar sua conta bancária.</p>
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
