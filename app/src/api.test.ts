import { afterEach, describe, expect, it, vi } from 'vitest';
import { dashboardData } from './test-data';

const session = { csrfToken: 'test-token' };
const dashboard = dashboardData;

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('API', () => {
  it('obtém a sessão e envia o token no dashboard', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(session)).mockResolvedValueOnce(response(dashboard));
    vi.stubGlobal('fetch', fetch);
    const { getDashboard } = await import('./api');

    expect(await getDashboard()).toEqual(dashboard);
    expect(fetch).toHaveBeenNthCalledWith(1, '/api/session', {
      credentials: 'same-origin',
      referrerPolicy: 'origin',
      method: 'GET',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/dashboard', {
      credentials: 'same-origin',
      referrerPolicy: 'origin',
      method: 'GET',
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': 'test-token' },
    });
  });

  it('renova uma sessão recusada antes da próxima tentativa', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(response(session))
      .mockResolvedValueOnce(response({}, 403))
      .mockResolvedValueOnce(response({ csrfToken: 'new-token' }))
      .mockResolvedValueOnce(response(dashboard));
    vi.stubGlobal('fetch', fetch);
    const { getDashboard } = await import('./api');

    await expect(getDashboard()).rejects.toThrow('403');
    expect(await getDashboard()).toEqual(dashboard);
    expect(fetch).toHaveBeenNthCalledWith(4, '/api/dashboard', expect.objectContaining({
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': 'new-token' },
    }));
  });

  it('informa quando a API retorna um formato inválido', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(session)).mockResolvedValueOnce(response({ balance: 'invalid' }));
    vi.stubGlobal('fetch', fetch);
    const { getDashboard } = await import('./api');

    await expect(getDashboard()).rejects.toThrow('dados de dashboard inválidos');
  });

  it('envia dados de autenticação em JSON e preserva erros de campo', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(session))
      .mockResolvedValueOnce(response({ error: 'Confira os dados.', errors: { email: 'E-mail inválido.' } }, 422));
    vi.stubGlobal('fetch', fetch);
    const { login } = await import('./api');

    await expect(login('invalid', 'senha-segura')).rejects.toMatchObject({ status: 422, errors: { email: 'E-mail inválido.' } });
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/auth/login', expect.objectContaining({
      method: 'POST',
      referrerPolicy: 'origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': 'test-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'invalid', password: 'senha-segura' }),
    }));
  });

  it('envia o mês selecionado sem alterar a URL padrão', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(session)).mockResolvedValueOnce(response(dashboard));
    vi.stubGlobal('fetch', fetch);
    const { getDashboard } = await import('./api');
    await getDashboard('2026-11');
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/dashboard?period=2026-11', expect.anything());
  });

  it('usa PUT e DELETE para editar e excluir lançamentos', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(session))
      .mockResolvedValueOnce(response({ id: 1, kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food', date: '2026-12-29', account: null }))
      .mockResolvedValueOnce(response({ message: 'Lançamento excluído.' }));
    vi.stubGlobal('fetch', fetch);
    const { updateTransaction, deleteTransaction } = await import('./api');
    await updateTransaction(1, { kind: 'expense', amountCents: 12000, description: 'Mercado', category: 'food', date: '2026-12-29', account: null });
    await deleteTransaction(1);
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/transactions/1', expect.objectContaining({ method: 'PUT' }));
    expect(fetch).toHaveBeenNthCalledWith(3, '/api/transactions/1', expect.objectContaining({ method: 'DELETE' }));
  });

  it('carrega contas e cadastra opções personalizadas', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(response(session))
      .mockResolvedValueOnce(response({ transactions: [], categories: [], accounts: [{ id: 'acc_1', label: 'Aluguel' }] }))
      .mockResolvedValueOnce(response({ id: 'cat_1', label: 'Pets' }));
    vi.stubGlobal('fetch', fetch);
    const { getTransactions, createTransactionOption } = await import('./api');
    expect((await getTransactions()).accounts).toEqual([{ id: 'acc_1', label: 'Aluguel' }]);
    expect(await createTransactionOption('category', 'Pets')).toEqual({ id: 'cat_1', label: 'Pets' });
    expect(fetch).toHaveBeenNthCalledWith(3, '/api/transaction-options/category', expect.objectContaining({ method: 'POST', body: JSON.stringify({ label: 'Pets' }) }));
  });

  it('efetiva e desfaz pagamentos por mês sem enviar a previsão', async () => {
    const account = { id: 'acc_1', label: 'Energia', amountCents: 15000, dueDate: '2026-12-10', category: null, paid: true, status: 'paid', recurring: true, payments: { '2026-12': { amountCents: 18500, paidAt: '2026-12-15' } } };
    const fetch = vi.fn().mockResolvedValueOnce(response(session)).mockResolvedValueOnce(response(account)).mockResolvedValueOnce(response({ ...account, paid: false, payments: {} }));
    vi.stubGlobal('fetch', fetch);
    const { saveAccountPayment, deleteAccountPayment } = await import('./api');
    expect((await saveAccountPayment('acc_1', '2026-12', { amountCents: 18500, paidAt: '2026-12-15' })).payments?.['2026-12']?.amountCents).toBe(18500);
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/accounts/acc_1/payments/2026-12', expect.objectContaining({ method: 'PUT', body: JSON.stringify({ amountCents: 18500, paidAt: '2026-12-15' }) }));
    expect((await deleteAccountPayment('acc_1', '2026-12')).payments).toEqual({});
    expect(fetch).toHaveBeenNthCalledWith(3, '/api/accounts/acc_1/payments/2026-12', expect.objectContaining({ method: 'DELETE' }));
  });
});
