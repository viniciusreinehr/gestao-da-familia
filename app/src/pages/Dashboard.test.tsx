import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDashboard } from '../api';
import { dashboardData } from '../test-data';
import { Dashboard } from './Dashboard';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  getDashboard: vi.fn(),
}));

afterEach(() => vi.resetAllMocks());

describe('Dashboard', () => {
  it('exibe os dados reais recebidos da API', async () => {
    vi.mocked(getDashboard).mockResolvedValue(dashboardData);
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando');
    expect(await screen.findByText(/1\.430,00/)).toBeInTheDocument();
    expect(screen.getAllByText(/3\.850,00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2\.420,00/).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Resumo Familiar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contas da casa' })).toBeInTheDocument();
    expect(screen.getByText('Vence hoje')).toBeInTheDocument();
    expect(screen.getByText('Valores efetivados')).toBeInTheDocument();
    expect(screen.queryByText(/demonstração/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novo lançamento' })).toHaveAttribute('href', '/lancamentos');
    expect(screen.getByRole('link', { name: 'Ver evolução' })).toHaveAttribute('href', '/evolucao');
    expect(screen.getByRole('table', { name: 'Entradas e saídas por mês' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Entradas e saídas por mês' }).parentElement).toHaveClass('sr-only');
  });

  it('alinha a base do botão de novo lançamento com o campo de mês', () => {
    vi.mocked(getDashboard).mockResolvedValue(dashboardData);
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    const input = screen.getByLabelText('Mês do resumo');
    const button = screen.getByRole('link', { name: 'Novo lançamento' });
    expect(input.parentElement?.parentElement).toBe(button.parentElement);
    expect(button.parentElement).toHaveClass('items-end', 'sm:shrink-0');
    expect(input).toHaveClass('min-h-12');
    expect(button).toHaveClass('min-h-12', 'shrink-0');
  });

  it('destaca somente a sobra negativa com fundo claro e textos vermelhos', async () => {
    vi.mocked(getDashboard).mockResolvedValue({ ...dashboardData, balance: -125.5, effectiveBalance: -125.5 });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    const balance = await screen.findByRole('region', { name: 'Sobra do mês' });
    expect(balance).toHaveClass('border-[#f0c8c8]', 'bg-[#fbecec]');
    expect(within(balance).getByRole('heading', { name: 'Sobra do mês' })).toHaveClass('text-[#a33232]');
    expect(within(balance).getByText(/-R\$\s*125,50/)).toHaveClass('text-[#a33232]');
    expect(balance.querySelector('svg')?.parentElement).toHaveClass('text-[#a33232]');
    for (const title of ['O que entrou', 'O que saiu']) {
      const metric = screen.getByRole('region', { name: title });
      expect(metric).toHaveClass('border-line', 'bg-white');
      expect(within(metric).getByRole('heading', { name: title })).toHaveClass('text-muted');
    }
  });

  it('restaura o destaque verde para a sobra zero e positiva', async () => {
    vi.mocked(getDashboard).mockResolvedValueOnce({ ...dashboardData, balance: -1 })
      .mockResolvedValueOnce({ ...dashboardData, balance: 0, period: '2026-11' })
      .mockResolvedValueOnce({ ...dashboardData, balance: 1, period: '2026-10' });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(await screen.findByRole('region', { name: 'Sobra do mês' })).toHaveClass('bg-[#fbecec]');
    fireEvent.change(screen.getByLabelText('Mês do resumo'), { target: { value: '2026-11' } });
    const zero = await screen.findByRole('region', { name: 'Sobra do mês' });
    expect(zero).toHaveClass('border-[#cce3d8]', 'bg-[#edf7f1]');
    expect(within(zero).getByText(/R\$\s*0,00/)).toHaveClass('text-brand');
    expect(within(zero).getByRole('heading', { name: 'Sobra do mês' })).toHaveClass('text-muted');
    fireEvent.change(screen.getByLabelText('Mês do resumo'), { target: { value: '2026-10' } });
    const positive = await screen.findByRole('region', { name: 'Sobra do mês' });
    expect(positive).toHaveClass('border-[#cce3d8]', 'bg-[#edf7f1]');
    expect(within(positive).getByText(/R\$\s*1,00/)).toHaveClass('text-brand');
  });

  it('permite tentar novamente após uma falha', async () => {
    vi.mocked(getDashboard)
      .mockRejectedValueOnce(new Error('API indisponível.'))
      .mockResolvedValueOnce({ ...dashboardData, balance: 42 });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(await screen.findByRole('alert')).toHaveTextContent('API indisponível.');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText(/42,00/)).toBeInTheDocument();
  });

  it('solicita dados do mês selecionado e trata lista vazia', async () => {
    vi.mocked(getDashboard).mockResolvedValueOnce(dashboardData)
      .mockResolvedValueOnce({ ...dashboardData, period: '2026-11', balance: 1100, accounts: [], evolution: [] });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    await screen.findByText(/1\.430,00/);
    const input = screen.getByLabelText('Mês do resumo');
    expect(input).toHaveAttribute('type', 'month');
    fireEvent.change(input, { target: { value: '2026-11' } });
    expect(await screen.findByText(/1\.100,00/)).toBeInTheDocument();
    expect(getDashboard).toHaveBeenLastCalledWith('2026-11');
    expect(screen.getByText('Nenhuma conta para este mês.')).toBeInTheDocument();
  });

  it('permite selecionar um mês futuro e mostra a previsão separada', async () => {
    vi.mocked(getDashboard).mockResolvedValueOnce(dashboardData)
      .mockResolvedValueOnce({ ...dashboardData, isFuture: true, income: 500, expenses: 200, balance: 300, effectiveIncome: 0, effectiveExpenses: 0, effectiveBalance: 0, plannedIncome: 500, plannedExpenses: 200, plannedBalance: 300 });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    await screen.findByText(/1\.430,00/);
    const input = screen.getByLabelText('Mês do resumo') as HTMLInputElement;
    const future = `${Number(input.value.slice(0, 4)) + 3}-02`;
    fireEvent.change(input, { target: { value: future } });
    expect(await screen.findByText('Previsão do mês')).toBeInTheDocument();
    expect(getDashboard).toHaveBeenLastCalledWith(future);
    expect(screen.getByText(/Previsto: entradas/)).toBeInTheDocument();
  });

  it('não consulta a API ao limpar o campo e restaura o mês válido ao sair', async () => {
    vi.mocked(getDashboard).mockResolvedValue(dashboardData);
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    await screen.findByText(/1\.430,00/);
    const input = screen.getByLabelText('Mês do resumo') as HTMLInputElement;
    const current = input.value;
    fireEvent.change(input, { target: { value: '' } });
    expect(getDashboard).toHaveBeenCalledTimes(1);
    fireEvent.blur(input);
    expect(input).toHaveValue(current);
  });

  it('mantém nomes longos de contas e categorias com quebra dentro do card', async () => {
    const name = 'ContaSemEspacos'.repeat(8);
    const category = 'CategoriaSemEspacos'.repeat(8);
    vi.mocked(getDashboard).mockResolvedValue({ ...dashboardData, accounts: [{ ...dashboardData.accounts[0], name, category }] });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(await screen.findByText(name)).toHaveClass('[overflow-wrap:anywhere]');
    expect(screen.getByText(category)).toHaveClass('[overflow-wrap:anywhere]');
    expect(screen.getByRole('region', { name: 'Contas da casa' })).toHaveClass('min-w-0');
  });
});
