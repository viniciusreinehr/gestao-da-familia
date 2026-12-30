import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createTransactionOption, deleteAccount, getAccounts, updateAccount } from '../api';
import type { Account } from '../api';
import { Accounts } from './Accounts';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  createAccount: vi.fn(), createTransactionOption: vi.fn(), deleteAccount: vi.fn(), getAccounts: vi.fn(), updateAccount: vi.fn(),
}));

const account: Account = { id: 'acc_1', label: 'Aluguel', amountCents: 90000, dueDate: '2026-12-05', category: 'housing', paid: true, status: 'paid' };
const categories = [{ id: 'housing', label: 'Moradia' }];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getAccounts).mockResolvedValue({ accounts: [], categories });
});

describe('Contas', () => {
  it('cadastra uma conta em modal e a lista', async () => {
    vi.mocked(createAccount).mockResolvedValue(account);
    render(<Accounts />);
    await screen.findByText('Você ainda não tem contas cadastradas.');
    fireEvent.click(screen.getByRole('button', { name: 'Nova conta' }));
    const modal = screen.getByRole('dialog', { name: 'Nova conta' });
    fireEvent.change(within(modal).getByLabelText('Nome da conta'), { target: { value: 'Aluguel' } });
    fireEvent.change(within(modal).getByLabelText('Categoria'), { target: { value: 'housing' } });
    fireEvent.change(within(modal).getByLabelText('Valor (R$)'), { target: { value: '900,00' } });
    fireEvent.change(within(modal).getByLabelText('Vencimento'), { target: { value: '2026-12-05' } });
    fireEvent.click(within(modal).getByRole('checkbox', { name: 'Conta paga' }));
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar conta' }));
    expect(await screen.findByText('Conta cadastrada.')).toBeInTheDocument();
    expect(screen.getByText('Aluguel')).toBeInTheDocument();
    expect(createAccount).toHaveBeenCalledWith({ label: 'Aluguel', category: 'housing', amountCents: 90000, dueDate: '2026-12-05', paid: true });
  });

  it('filtra, edita e exclui contas', async () => {
    vi.mocked(getAccounts).mockResolvedValue({ accounts: [account, { ...account, id: 'acc_2', label: 'Internet', paid: false, status: 'overdue' }], categories });
    vi.mocked(updateAccount).mockResolvedValue({ ...account, label: 'Aluguel novo' });
    vi.mocked(deleteAccount).mockResolvedValue(undefined);
    render(<Accounts />);
    await screen.findByText('Aluguel');
    fireEvent.click(screen.getByRole('button', { name: 'Em atraso' }));
    expect(screen.queryByText('Aluguel')).not.toBeInTheDocument();
    expect(screen.getByText('Internet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Editar Aluguel' }));
    const modal = screen.getByRole('dialog');
    fireEvent.change(within(modal).getByLabelText('Nome da conta'), { target: { value: 'Aluguel novo' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar conta' }));
    expect(await screen.findByText('Aluguel novo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Aluguel novo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir conta' }));
    expect(await screen.findByText('Conta excluída.')).toBeInTheDocument();
  });

  it('permite cadastrar categoria na aba de categorias', async () => {
    vi.mocked(createTransactionOption).mockResolvedValue({ id: 'cat_pets', label: 'Pets' });
    render(<Accounts />);
    await screen.findByText('Você ainda não tem contas cadastradas.');
    fireEvent.click(screen.getByRole('button', { name: 'Categorias' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nova categoria' }));
    const modal = screen.getByRole('dialog');
    fireEvent.change(within(modal).getByLabelText('Nome da categoria'), { target: { value: 'Pets' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Pets')).toBeInTheDocument();
  });

  it('marca uma conta como paga para aparecer no extrato', async () => {
    vi.mocked(getAccounts).mockResolvedValue({ accounts: [{ ...account, paid: false, status: 'pending' }], categories });
    vi.mocked(updateAccount).mockResolvedValue(account);
    render(<Accounts />);
    await screen.findByText('Aluguel');
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como paga Aluguel' }));
    expect(await screen.findByText('Conta marcada como paga.')).toBeInTheDocument();
    expect(updateAccount).toHaveBeenCalledWith('acc_1', expect.objectContaining({ paid: true }));
  });

  it('cadastra categoria dentro de Nova conta sem perder os dados preenchidos', async () => {
    vi.mocked(createTransactionOption).mockResolvedValue({ id: 'cat_pets', label: 'Pets' });
    vi.mocked(createAccount).mockResolvedValue({ ...account, category: 'cat_pets' });
    render(<Accounts />);
    await screen.findByText('Você ainda não tem contas cadastradas.');
    fireEvent.click(screen.getByRole('button', { name: 'Nova conta' }));
    fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Aluguel' } });
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '900,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar categoria' }));
    expect(screen.getByRole('dialog', { name: 'Adicionar categoria' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nome da categoria'), { target: { value: 'Pets' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar categoria' }));
    expect(await screen.findByRole('dialog', { name: 'Nova conta' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da conta')).toHaveValue('Aluguel');
    expect(screen.getByLabelText('Valor (R$)')).toHaveValue('900,00');
    expect(screen.getByLabelText('Categoria')).toHaveValue('cat_pets');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar conta' }));
    expect(await screen.findByText('Conta cadastrada.')).toBeInTheDocument();
    expect(createAccount).toHaveBeenCalledWith(expect.objectContaining({ label: 'Aluguel', category: 'cat_pets' }));
  });
});
