import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteTransaction, getAccounts, getTransactions, restoreTransaction } from '../api';
import type { Account, Transaction } from '../api';
import { Statement } from './Statement';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  deleteTransaction: vi.fn(), getAccounts: vi.fn(), getTransactions: vi.fn(), restoreTransaction: vi.fn(),
}));

const transaction: Transaction = { id: 1, kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food', date: '2026-12-29', account: null };
const account: Account = { id: 'acc_1', label: 'Aluguel', amountCents: 90000, dueDate: '2026-12-05', paidAt: '2026-12-28', category: 'housing', paid: true, status: 'paid' };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getTransactions).mockResolvedValue({ transactions: [transaction], categories: [], accounts: [] });
  vi.mocked(getAccounts).mockResolvedValue({ accounts: [account, { ...account, id: 'acc_2', label: 'Internet', paid: false, status: 'pending' }], categories: [] });
});

describe('Extrato', () => {
  it('reúne lançamentos rápidos e somente contas pagas', async () => {
    render(<MemoryRouter><Statement /></MemoryRouter>);
    expect(await screen.findByText('Mercado')).toBeInTheDocument();
    expect(screen.getByText('Aluguel')).toBeInTheDocument();
    expect(screen.queryByText('Internet')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar Mercado' })).toHaveAttribute('href', '/lancamentos?editar=1');
    fireEvent.click(screen.getByRole('button', { name: 'Contas efetivadas' }));
    expect(screen.queryByText('Mercado')).not.toBeInTheDocument();
    expect(screen.getByText('Aluguel')).toBeInTheDocument();
  });

  it('permite excluir e desfazer um lançamento rápido', async () => {
    vi.mocked(deleteTransaction).mockResolvedValue(undefined);
    vi.mocked(restoreTransaction).mockResolvedValue(transaction);
    render(<MemoryRouter><Statement /></MemoryRouter>);
    await screen.findByText('Mercado');
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Mercado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir lançamento' }));
    expect(await screen.findByText('Lançamento excluído.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(await screen.findByText('Lançamento restaurado.')).toBeInTheDocument();
    expect(screen.getByText('Mercado')).toBeInTheDocument();
  });

  it('quebra descrições e detalhes longos sem retirar ações do extrato', async () => {
    const description = 'DescricaoSemEspacos'.repeat(8);
    const category = 'CategoriaSemEspacos'.repeat(8);
    vi.mocked(getTransactions).mockResolvedValue({ transactions: [{ ...transaction, description }], categories: [{ id: 'food', label: category }], accounts: [] });
    render(<MemoryRouter><Statement /></MemoryRouter>);

    expect(await screen.findByText(description)).toHaveClass('[overflow-wrap:anywhere]');
    expect(screen.getByText((text) => text.includes(category))).toHaveClass('[overflow-wrap:anywhere]');
    expect(screen.getByRole('link', { name: `Editar ${description}` })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Excluir ${description}` })).toBeInTheDocument();
  });

  it('exibe os valores efetivados de cada mês separadamente', async () => {
    vi.mocked(getAccounts).mockResolvedValue({ accounts: [{ ...account, payments: { '2026-12': { amountCents: 95000, paidAt: '2026-12-15' }, '2027-01': { amountCents: 92000, paidAt: '2027-01-15' } } }], categories: [] });
    render(<MemoryRouter><Statement /></MemoryRouter>);

    expect(await screen.findByText('− R$ 950,00')).toBeInTheDocument();
    expect(screen.getByText('− R$ 920,00')).toBeInTheDocument();
    expect(screen.getByText(/Conta efetivada · 12\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/Conta efetivada · 01\/2027/)).toBeInTheDocument();
  });
});
