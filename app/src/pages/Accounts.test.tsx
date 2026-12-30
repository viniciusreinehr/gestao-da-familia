import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAccount, createTransactionOption, deleteAccount, deleteAccountPayment, getAccounts, saveAccountPayment, updateAccount } from '../api';
import type { Account } from '../api';
import { Accounts } from './Accounts';

vi.mock('../api', async (importOriginal) => ({
  ...await importOriginal<typeof import('../api')>(),
  createAccount: vi.fn(), createTransactionOption: vi.fn(), deleteAccount: vi.fn(), deleteAccountPayment: vi.fn(), getAccounts: vi.fn(), saveAccountPayment: vi.fn(), updateAccount: vi.fn(),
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
    fireEvent.change(within(modal).getByLabelText('Valor previsto (R$)'), { target: { value: '900,00' } });
    fireEvent.change(within(modal).getByLabelText('Vencimento'), { target: { value: '2026-12-05' } });
    fireEvent.click(within(modal).getByRole('checkbox', { name: 'Conta paga' }));
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar conta' }));
    expect(await screen.findByText('Conta cadastrada.')).toBeInTheDocument();
    expect(screen.getByText('Aluguel')).toBeInTheDocument();
    expect(createAccount).toHaveBeenCalledWith({ label: 'Aluguel', category: 'housing', amountCents: 90000, dueDate: '2026-12-05', paid: true, recurring: true });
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

  it('efetiva o valor real de um mês sem alterar a previsão e permite desfazer', async () => {
    vi.mocked(getAccounts).mockResolvedValue({ accounts: [{ ...account, paid: false, status: 'pending' }], categories });
    vi.mocked(saveAccountPayment).mockResolvedValue({ ...account, payments: { '2026-12': { amountCents: 95000, paidAt: '2026-12-15' } } });
    vi.mocked(deleteAccountPayment).mockResolvedValue({ ...account, paid: false, status: 'pending', payments: {} });
    render(<Accounts />);
    await screen.findByText('Aluguel');
    fireEvent.change(screen.getByLabelText('Mês de efetivação'), { target: { value: '2026-12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Efetivar valor de Aluguel' }));
    const modal = screen.getByRole('dialog', { name: 'Efetivar valor' });
    expect(within(modal).getByLabelText('Valor efetivado (R$)')).toHaveValue('900,00');
    fireEvent.change(within(modal).getByLabelText('Valor efetivado (R$)'), { target: { value: '950,00' } });
    fireEvent.change(within(modal).getByLabelText('Data do pagamento'), { target: { value: '2026-12-15' } });
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar valor efetivado' }));
    expect(await screen.findByText('Valor efetivado.')).toBeInTheDocument();
    expect(saveAccountPayment).toHaveBeenCalledWith('acc_1', '2026-12', { amountCents: 95000, paidAt: '2026-12-15' });
    expect(screen.getByText('Efetivado: R$ 950,00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer pagamento de Aluguel' }));
    expect(await screen.findByText('Pagamento desfeito.')).toBeInTheDocument();
    expect(deleteAccountPayment).toHaveBeenCalledWith('acc_1', '2026-12');
  });

  it('aplica a máscara à previsão e ao valor efetivado sem alterar a previsão', async () => {
    vi.mocked(getAccounts).mockResolvedValue({ accounts: [{ ...account, amountCents: null, paid: false, status: 'pending' }], categories });
    vi.mocked(updateAccount).mockResolvedValue({ ...account, amountCents: 123456 });
    vi.mocked(saveAccountPayment).mockResolvedValue({ ...account, amountCents: 123456, payments: { '2026-12': { amountCents: 98765, paidAt: '2026-12-15' } } });
    render(<Accounts />);
    await screen.findByText('Aluguel');
    fireEvent.click(screen.getByRole('button', { name: 'Editar Aluguel' }));
    let modal = screen.getByRole('dialog', { name: 'Editar conta' });
    const forecast = within(modal).getByLabelText('Valor previsto (R$)');
    expect(forecast).toHaveValue('');
    fireEvent.change(forecast, { target: { value: '123456' } });
    expect(forecast).toHaveValue('1.234,56');
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar conta' }));
    expect(await screen.findByText('Conta atualizada.')).toBeInTheDocument();
    expect(updateAccount).toHaveBeenCalledWith('acc_1', expect.objectContaining({ amountCents: 123456 }));
    fireEvent.change(screen.getByLabelText('Mês de efetivação'), { target: { value: '2026-12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Efetivar valor de Aluguel' }));
    modal = screen.getByRole('dialog', { name: 'Efetivar valor' });
    const payment = within(modal).getByLabelText('Valor efetivado (R$)');
    expect(payment).toHaveValue('1.234,56');
    fireEvent.change(payment, { target: { value: 'R$ 987,65' } });
    expect(payment).toHaveValue('987,65');
    fireEvent.click(within(modal).getByRole('button', { name: 'Salvar valor efetivado' }));
    expect(await screen.findByText('Valor efetivado.')).toBeInTheDocument();
    expect(saveAccountPayment).toHaveBeenCalledWith('acc_1', '2026-12', expect.objectContaining({ amountCents: 98765 }));
  });

  it('cadastra categoria dentro de Nova conta sem perder os dados preenchidos', async () => {
    vi.mocked(createTransactionOption).mockResolvedValue({ id: 'cat_pets', label: 'Pets' });
    vi.mocked(createAccount).mockResolvedValue({ ...account, category: 'cat_pets' });
    render(<Accounts />);
    await screen.findByText('Você ainda não tem contas cadastradas.');
    fireEvent.click(screen.getByRole('button', { name: 'Nova conta' }));
    fireEvent.change(screen.getByLabelText('Nome da conta'), { target: { value: 'Aluguel' } });
    fireEvent.change(screen.getByLabelText('Valor previsto (R$)'), { target: { value: '900,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar categoria' }));
    expect(screen.getByRole('dialog', { name: 'Adicionar categoria' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Nome da categoria'), { target: { value: 'Pets' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar categoria' }));
    expect(await screen.findByRole('dialog', { name: 'Nova conta' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da conta')).toHaveValue('Aluguel');
    expect(screen.getByLabelText('Valor previsto (R$)')).toHaveValue('900,00');
    expect(screen.getByLabelText('Categoria')).toHaveValue('cat_pets');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar conta' }));
    expect(await screen.findByText('Conta cadastrada.')).toBeInTheDocument();
    expect(createAccount).toHaveBeenCalledWith(expect.objectContaining({ label: 'Aluguel', category: 'cat_pets' }));
  });

  it('mantém nomes longos de contas e categorias dentro da lista', async () => {
    const label = 'ContaSemEspacos'.repeat(8);
    const category = 'CategoriaSemEspacos'.repeat(8);
    vi.mocked(getAccounts).mockResolvedValue({ accounts: [{ ...account, label }], categories: [{ id: 'housing', label: category }] });
    render(<Accounts />);

    expect(await screen.findByText(label)).toHaveClass('[overflow-wrap:anywhere]');
    expect(screen.getByText(category)).toHaveClass('[overflow-wrap:anywhere]');
    fireEvent.click(screen.getByRole('button', { name: 'Categorias' }));
    expect(screen.getByText(category)).toHaveClass('[overflow-wrap:anywhere]');
  });
});
