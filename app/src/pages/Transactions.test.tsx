import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createTransaction, deleteTransaction, getTransactions, restoreTransaction, updateTransaction } from '../api';
import type { Transaction } from '../api';
import { Transactions } from './Transactions';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  createTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  getTransactions: vi.fn(),
  restoreTransaction: vi.fn(),
  updateTransaction: vi.fn(),
}));

const categories = [{ id: 'food', label: 'Alimentação' }, { id: 'income', label: 'Renda' }];
const transaction: Transaction = { id: 1, kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food', date: '2026-12-29', account: null };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getTransactions).mockResolvedValue({ transactions: [], categories });
});

describe('Lançamento Rápido', () => {
  it('salva valor brasileiro e exibe o lançamento', async () => {
    vi.mocked(createTransaction).mockResolvedValue(transaction);
    render(<Transactions />);
    await screen.findByRole('option', { name: 'Alimentação' });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '120,00' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Mercado' } });
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));
    expect(await screen.findByText('Lançamento salvo.')).toBeInTheDocument();
    expect(screen.getByText('Mercado', { selector: 'p' })).toBeInTheDocument();
    expect(createTransaction).toHaveBeenCalledWith(expect.objectContaining({ kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food' }));
  });

  it('permite editar e desfazer uma exclusão', async () => {
    vi.mocked(getTransactions).mockResolvedValue({ transactions: [transaction], categories });
    vi.mocked(updateTransaction).mockResolvedValue({ ...transaction, amountCents: 15000 });
    vi.mocked(deleteTransaction).mockResolvedValue(undefined);
    vi.mocked(restoreTransaction).mockResolvedValue(transaction);
    render(<Transactions />);
    await screen.findByText('Mercado', { selector: 'p' });
    fireEvent.click(screen.getByRole('button', { name: 'Editar Mercado' }));
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '150,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByText('Lançamento atualizado.')).toBeInTheDocument();
    expect(updateTransaction).toHaveBeenCalledWith(1, expect.objectContaining({ amountCents: 15000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Mercado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir lançamento' }));
    expect(await screen.findByText('Lançamento excluído.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }));
    expect(await screen.findByText('Lançamento restaurado.')).toBeInTheDocument();
  });

  it('mantém dados e mostra erros de validação', async () => {
    vi.mocked(createTransaction).mockRejectedValue(new ApiError('Confira os dados.', 422, { description: 'Descrição inválida.' }));
    render(<Transactions />);
    await screen.findByRole('option', { name: 'Alimentação' });
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '120,00' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Mercado' } });
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'food' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));
    expect(await screen.findByText('Descrição inválida.')).toBeInTheDocument();
    expect(screen.getByLabelText('Descrição')).toHaveValue('Mercado');
  });
});
