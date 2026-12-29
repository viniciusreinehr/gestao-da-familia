import { Link } from 'react-router-dom';

export function ComingSoon({ title }: { title: string }) {
  return <section className="max-w-xl rounded-2xl border border-line bg-white p-6 sm:p-8">
    <p className="mb-2 text-sm font-semibold text-brand">Em breve</p>
    <h1 className="text-2xl font-bold text-ink">{title}</h1>
    <p className="mb-6 mt-3 text-sm leading-6 text-muted">Esta área ainda não está disponível. O resumo familiar já pode ser consultado.</p>
    <Link className="inline-flex min-h-12 items-center font-semibold text-brand underline" to="/dashboard">Voltar ao resumo</Link>
  </section>;
}
