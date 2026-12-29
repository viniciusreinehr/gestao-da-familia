import { fireEvent, render, screen } from '@testing-library/react';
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
  it('exibe os dados mockados recebidos da API', async () => {
    vi.mocked(getDashboard).mockResolvedValue(dashboardData);
    render(<MemoryRouter><Dashboard /></MemoryRouter>);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando');
    expect(await screen.findByText(/1\.430,00/)).toBeInTheDocument();
    expect(screen.getAllByText(/3\.850,00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2\.420,00/).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: 'Resumo Familiar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Contas da casa' })).toBeInTheDocument();
    expect(screen.getByText('Vence hoje')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novo lançamento' })).toHaveAttribute('href', '/lancamentos');
    expect(screen.getByRole('link', { name: 'Ver evolução' })).toHaveAttribute('href', '/evolucao');
    expect(screen.getByRole('table', { name: 'Entradas e saídas por mês' })).toBeInTheDocument();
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
    fireEvent.change(screen.getByRole('combobox', { name: 'Mês do resumo' }), { target: { value: '2026-11' } });
    expect(await screen.findByText(/1\.100,00/)).toBeInTheDocument();
    expect(getDashboard).toHaveBeenLastCalledWith('2026-11');
    expect(screen.getByText('Você ainda não tem contas cadastradas.')).toBeInTheDocument();
  });
});
