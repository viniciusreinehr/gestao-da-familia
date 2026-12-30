import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createTransaction, createTransactionOption, deleteTransaction, getTransactions, restoreTransaction, updateTransaction } from '../api';
import type { Transaction } from '../api';
import { Transactions } from './Transactions';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  createTransaction: vi.fn(),
  createTransactionOption: vi.fn(),
  deleteTransaction: vi.fn(),
  getTransactions: vi.fn(),
  restoreTransaction: vi.fn(),
  updateTransaction: vi.fn(),
}));

const categories = [{ id: 'food', label: 'Alimentação' }, { id: 'income', label: 'Renda' }];
const transaction: Transaction = { id: 1, kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food', date: '2026-12-29', account: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getTransactions).mockResolvedValue({ transactions: [], categories, accounts: [] });
});

describe('Lançamento Rápido', () => {
  it('salva valor brasileiro e exibe o lançamento', async () => {
    vi.mocked(createTransaction).mockResolvedValue(transaction);
    render(<MemoryRouter><Transactions /></MemoryRouter>);
    await screen.findByRole('option', { name: 'Alimentação' });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '120,00' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Mercado' } });
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));
    expect(await screen.findByText('Lançamento salvo.')).toBeInTheDocument();
    expect(screen.queryByText('Mercado', { selector: 'p' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Seus lançamentos' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver extrato' })).toHaveAttribute('href', '/extrato');
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food' }));
  });

  it('permite editar um lançamento vindo do extrato', async () => {
    vi.mocked(getTransactions).mockResolvedValue({ transactions: [transaction], categories, accounts: [] });
    vi.mocked(updateTransaction).mockResolvedValue({ ...transaction, amountCents: 15000 });
    render(<MemoryRouter><Transactions editingId={1} /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Editar lançamento' })).toBeInTheDocument();
    expect(screen.getByLabelText('Descrição')).toHaveValue('Mercado');
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '150,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Lançamento atualizado.')).toBeInTheDocument();
    expect(updateTransaction).toHaveBeenCalledWith(1, expect.objectContaining({ amountCents: 15000 }));
  });

  it('mantém dados e mostra erros de validação', async () => {
    vi.mocked(createTransaction).mockRejectedValue(new ApiError('Confira os dados.', 422, { description: 'Descrição inválida.' }));
    render(<MemoryRouter><Transactions /></MemoryRouter>);
    await screen.findByRole('option', { name: 'Alimentação' });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '120,00' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Mercado' } });
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));
    expect(await screen.findByText('Descrição inválida.')).toBeInTheDocument();
    expect(screen.getByLabelText('Descrição')).toHaveValue('Mercado');
  });

  it('adiciona categoria e conta em modais e seleciona imediatamente', async () => {
    vi.mocked(createTransactionOption).mockImplementation(async (kind) => kind === 'category' ? { id: 'cat_new', label: 'Pets' } : { id: 'acc_new', label: 'Aluguel' });
    vi.mocked(createTransaction).mockResolvedValue(transaction);
    render(<MemoryRouter><Transactions /></MemoryRouter>);
    await screen.findByRole('option', { name: 'Alimentação' });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar categoria' }));
    let modal = screen.getByRole('dialog', { name: 'Adicionar categoria' });
    expect(within(modal).getByLabelText('Nome da categoria')).toHaveFocus();
    fireEvent.change(within(modal).getByLabelText('Nome da categoria'), { target: { value: 'Pets' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('option', { name: 'Pets' })).toBeInTheDocument();
    expect(screen.getByLabelText('Categoria')).toHaveValue('cat_new');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar conta' }));
    modal = screen.getByRole('dialog', { name: 'Adicionar conta' });
    fireEvent.change(within(modal).getByLabelText('Nome da conta'), { target: { value: 'Aluguel' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByRole('option', { name: 'Aluguel' })).toBeInTheDocument();
    expect(screen.getByLabelText('Contas da casa (opcional)')).toHaveValue('acc_new');
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '120,00' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Mercado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));
    expect(await screen.findByText('Lançamento salvo.')).toBeInTheDocument();
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ category: 'cat_new', accountId: 'acc_new', account: null }));
  });

  it('mantém a modal aberta em erro e fecha com Escape', async () => {
    vi.mocked(createTransactionOption).mockRejectedValue(new ApiError('Confira.', 422, { label: 'Nome indisponível.' }));
    render(<MemoryRouter><Transactions /></MemoryRouter>);
    await screen.findByRole('option', { name: 'Alimentação' });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar categoria' }));
    const modal = screen.getByRole('dialog');
    fireEvent.change(within(modal).getByLabelText('Nome da categoria'), { target: { value: 'Pets' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar' }));
    expect(await within(modal).findByRole('alert')).toHaveTextContent('Nome indisponível.');
    fireEvent.keyDown(modal, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adicionar categoria' })).toHaveFocus();
  });

  it('exibe os rótulos completos de entrada e saída', async () => {
    render(<MemoryRouter><Transactions /></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'O que saiu (Contas/Gastos)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'O que entrou (Receitas/Entradas)' })).toBeInTheDocument();
  });
});
