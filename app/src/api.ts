export interface DashboardData {
  balance: number;
  effectiveIncome: number;
  effectiveExpenses: number;
  effectiveBalance: number;
  plannedIncome: number;
  plannedExpenses: number;
  plannedBalance: number;
  isFuture: boolean;
  income: number;
  expenses: number;
  currency: string;
  period: string;
  source: 'real';
  accounts: DashboardAccount[];
  evolution: DashboardMonth[];
}

export interface DashboardAccount {
  id: string;
  name: string;
  category: string;
  amount: number | null;
  forecastAmount?: number | null;
  status: 'pending' | 'paid' | 'due_today' | 'due_soon' | 'overdue';
  dueDate: string | null;
}

export interface DashboardMonth {
  period: string;
  income: number;
  expenses: number;
  balance: number;
  effectiveIncome: number;
  effectiveExpenses: number;
  effectiveBalance: number;
  plannedIncome: number;
  plannedExpenses: number;
  plannedBalance: number;
}

export interface User {
  id: number;
  name: string;
}

export interface Category {
  id: string;
  label: string;
}

export interface AccountInput {
  label: string;
  amountCents: number | null;
  dueDate: string | null;
  category: string | null;
  paid: boolean;
  paidAt?: string | null;
  recurring?: boolean;
}

export interface Account extends AccountInput {
  id: string;
  status: 'pending' | 'paid' | 'due_today' | 'due_soon' | 'overdue';
  payments?: Record<string, AccountPayment>;
}

export interface AccountPayment {
  amountCents: number | null;
  paidAt: string | null;
}

export interface TransactionInput {
  kind: 'income' | 'expense';
  amountCents: number;
  description: string;
  category: string;
  date: string;
  account: string | null;
  accountId?: string | null;
}

export interface Transaction extends TransactionInput {
  id: number;
}

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly errors: Record<string, string> = {}) {
    super(message);
  }
}

const headers = { 'X-Requested-With': 'XMLHttpRequest' };
let session: Promise<string> | undefined;

async function request(path: string, token?: string, data?: unknown, method?: string): Promise<unknown> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    referrerPolicy: 'origin',
    method: method ?? (data === undefined ? 'GET' : 'POST'),
    headers: {
      ...headers,
      ...(token ? { 'X-CSRF-Token': token } : {}),
      ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const message = typeof payload === 'object' && payload !== null && 'error' in payload && typeof payload.error === 'string'
      ? payload.error : `Não foi possível carregar os dados (${response.status}).`;
    const errors = typeof payload === 'object' && payload !== null && 'errors' in payload && typeof payload.errors === 'object' && payload.errors !== null
      ? Object.fromEntries(Object.entries(payload.errors).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : {};

    if (response.status === 403 && token) session = undefined;
    throw new ApiError(message, response.status, errors);
  }

  return response.json();
}

function getToken(): Promise<string> {
  session ??= request('/api/session')
    .then((result) => {
      if (typeof result !== 'object' || result === null || !('csrfToken' in result) || typeof result.csrfToken !== 'string' || result.csrfToken.length === 0) {
        throw new Error('A API não retornou uma sessão válida.');
      }

      return result.csrfToken;
    })
    .catch((error: unknown) => {
      session = undefined;
      throw error;
    });

  return session;
}

async function authorized(path: string, data?: unknown, method?: string): Promise<unknown> {
  return request(path, await getToken(), data, method);
}

function message(value: unknown): string {
  if (typeof value !== 'object' || value === null || !('message' in value) || typeof value.message !== 'string') {
    throw new Error('A API não retornou uma confirmação válida.');
  }

  return value.message;
}

function user(value: unknown): User | null {
  if (typeof value !== 'object' || value === null || !('user' in value)) {
    throw new Error('A API não retornou uma sessão válida.');
  }

  if (value.user === null) return null;
  if (typeof value.user !== 'object' || !('id' in value.user) || typeof value.user.id !== 'number'
    || !('name' in value.user) || typeof value.user.name !== 'string') {
    throw new Error('A API não retornou um usuário válido.');
  }

  return { id: value.user.id, name: value.user.name };
}

export async function currentUser(): Promise<User | null> {
  return user(await authorized('/api/auth/me'));
}

export async function login(email: string, password: string): Promise<User> {
  const result = user(await authorized('/api/auth/login', { email, password }));
  if (result === null) throw new Error('A API não retornou um usuário válido.');
  return result;
}

export async function register(name: string, email: string, password: string, confirmPassword: string, acceptTerms: boolean): Promise<string> {
  return message(await authorized('/api/auth/register', { name, email, password, confirmPassword, acceptTerms }));
}

export async function logout(): Promise<void> {
  await authorized('/api/auth/logout', {});
}

export async function forgotPassword(email: string): Promise<string> {
  return message(await authorized('/api/auth/forgot-password', { email }));
}

export async function validateReset(token: string): Promise<boolean> {
  const result = await authorized('/api/auth/reset/validate', { token });
  if (typeof result !== 'object' || result === null || !('valid' in result) || typeof result.valid !== 'boolean') {
    throw new Error('A API não retornou uma recuperação válida.');
  }
  return result.valid;
}

export async function resetPassword(token: string, password: string, confirmPassword: string): Promise<string> {
  return message(await authorized('/api/auth/reset', { token, password, confirmPassword }));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isTransaction(value: unknown): value is Transaction {
  return isRecord(value) && typeof value.id === 'number' && Number.isInteger(value.id)
    && (value.kind === 'income' || value.kind === 'expense') && isNumber(value.amountCents) && Number.isInteger(value.amountCents) && value.amountCents > 0 && value.amountCents <= 999999999
    && typeof value.description === 'string' && typeof value.category === 'string'
    && isDate(value.date)
    && (value.account === null || typeof value.account === 'string')
    && (value.accountId === undefined || value.accountId === null || typeof value.accountId === 'string');
}

function isOption(value: unknown): value is Category {
  return isRecord(value) && typeof value.id === 'string' && typeof value.label === 'string';
}

function isManagedAccount(value: unknown): value is Account {
  return isOption(value) && 'amountCents' in value && (value.amountCents === null || (isNumber(value.amountCents) && Number.isInteger(value.amountCents)))
    && 'dueDate' in value && (value.dueDate === null || isDate(value.dueDate))
    && 'category' in value && (value.category === null || typeof value.category === 'string')
    && 'paid' in value && typeof value.paid === 'boolean'
    && (!('paidAt' in value) || value.paidAt === null || isDate(value.paidAt))
    && (!('recurring' in value) || typeof value.recurring === 'boolean')
    && (!('payments' in value) || (isRecord(value.payments) && Object.entries(value.payments).every(([period, payment]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(period) && isRecord(payment)
      && 'amountCents' in payment && (payment.amountCents === null || (isNumber(payment.amountCents) && Number.isInteger(payment.amountCents) && payment.amountCents > 0))
      && 'paidAt' in payment && (payment.paidAt === null || isDate(payment.paidAt)))))
    && 'status' in value && typeof value.status === 'string' && ['pending', 'paid', 'due_today', 'due_soon', 'overdue'].includes(value.status);
}

export async function getAccounts(): Promise<{ accounts: Account[]; categories: Category[] }> {
  const result = await authorized('/api/accounts');
  if (!isRecord(result) || !Array.isArray(result.accounts) || !result.accounts.every(isManagedAccount)
    || !Array.isArray(result.categories) || !result.categories.every(isOption)) throw new Error('A API não retornou as contas válidas.');
  return { accounts: result.accounts, categories: result.categories };
}

export async function createAccount(data: AccountInput): Promise<Account> {
  const result = await authorized('/api/accounts', data);
  if (!isManagedAccount(result)) throw new Error('A API não retornou uma conta válida.');
  return result;
}

export async function updateAccount(id: string, data: AccountInput): Promise<Account> {
  const result = await authorized(`/api/accounts/${encodeURIComponent(id)}`, data, 'PUT');
  if (!isManagedAccount(result)) throw new Error('A API não retornou uma conta válida.');
  return result;
}

export async function deleteAccount(id: string): Promise<void> {
  await authorized(`/api/accounts/${encodeURIComponent(id)}`, undefined, 'DELETE');
}

export async function saveAccountPayment(id: string, period: string, data: AccountPayment): Promise<Account> {
  const result = await authorized(`/api/accounts/${encodeURIComponent(id)}/payments/${encodeURIComponent(period)}`, data, 'PUT');
  if (!isManagedAccount(result)) throw new Error('A API não retornou uma conta válida.');
  return result;
}

export async function deleteAccountPayment(id: string, period: string): Promise<Account> {
  const result = await authorized(`/api/accounts/${encodeURIComponent(id)}/payments/${encodeURIComponent(period)}`, undefined, 'DELETE');
  if (!isManagedAccount(result)) throw new Error('A API não retornou uma conta válida.');
  return result;
}

export async function getTransactions(): Promise<{ transactions: Transaction[]; categories: Category[]; accounts: Category[] }> {
  const result = await authorized('/api/transactions');
  if (!isRecord(result) || !Array.isArray(result.transactions) || !result.transactions.every(isTransaction)
    || !Array.isArray(result.categories) || !result.categories.every(isOption)
    || !Array.isArray(result.accounts) || !result.accounts.every(isOption)) {
    throw new Error('A API não retornou os lançamentos válidos.');
  }
  return { transactions: result.transactions, categories: result.categories, accounts: result.accounts };
}

export async function createTransactionOption(kind: 'category' | 'account', label: string): Promise<Category> {
  const result = await authorized(`/api/transaction-options/${kind}`, { label });
  if (!isOption(result)) throw new Error('A API não retornou uma opção válida.');
  return result;
}

async function transaction(value: unknown): Promise<Transaction> {
  if (!isTransaction(value)) throw new Error('A API não retornou um lançamento válido.');
  return value;
}

export async function createTransaction(data: TransactionInput): Promise<Transaction> {
  return transaction(await authorized('/api/transactions', data));
}

export async function updateTransaction(id: number, data: TransactionInput): Promise<Transaction> {
  return transaction(await authorized(`/api/transactions/${id}`, data, 'PUT'));
}

export async function deleteTransaction(id: number): Promise<void> {
  await authorized(`/api/transactions/${id}`, undefined, 'DELETE');
}

export async function restoreTransaction(id: number): Promise<Transaction> {
  return transaction(await authorized(`/api/transactions/${id}/restore`, {}));
}

function isPeriod(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function isAccount(value: unknown): value is DashboardAccount {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
    && typeof value.category === 'string' && (value.amount === null || isNumber(value.amount))
    && (!('forecastAmount' in value) || value.forecastAmount === null || isNumber(value.forecastAmount))
    && typeof value.status === 'string' && ['pending', 'paid', 'due_today', 'due_soon', 'overdue'].includes(value.status)
    && (value.dueDate === null || isDate(value.dueDate));
}

function isMonth(value: unknown): value is DashboardMonth {
  return isRecord(value) && isPeriod(value.period) && isNumber(value.income) && isNumber(value.expenses) && isNumber(value.balance)
    && isNumber(value.effectiveIncome) && isNumber(value.effectiveExpenses) && isNumber(value.effectiveBalance)
    && isNumber(value.plannedIncome) && isNumber(value.plannedExpenses) && isNumber(value.plannedBalance);
}

function isDashboardData(value: unknown): value is DashboardData {
  return typeof value === 'object' && value !== null
    && 'balance' in value && isNumber(value.balance)
    && 'effectiveIncome' in value && isNumber(value.effectiveIncome) && 'effectiveExpenses' in value && isNumber(value.effectiveExpenses) && 'effectiveBalance' in value && isNumber(value.effectiveBalance)
    && 'plannedIncome' in value && isNumber(value.plannedIncome) && 'plannedExpenses' in value && isNumber(value.plannedExpenses) && 'plannedBalance' in value && isNumber(value.plannedBalance)
    && 'isFuture' in value && typeof value.isFuture === 'boolean'
    && 'income' in value && isNumber(value.income) && 'expenses' in value && isNumber(value.expenses)
    && 'currency' in value && typeof value.currency === 'string' && /^[A-Z]{3}$/.test(value.currency)
    && 'period' in value && isPeriod(value.period)
    && 'source' in value && value.source === 'real'
    && 'accounts' in value && Array.isArray(value.accounts) && value.accounts.every(isAccount)
    && 'evolution' in value && Array.isArray(value.evolution) && value.evolution.every(isMonth);
}

export async function getDashboard(period?: string): Promise<DashboardData> {
  const token = await getToken();

  try {
    const data = await request(period ? `/api/dashboard?period=${encodeURIComponent(period)}` : '/api/dashboard', token);

    if (!isDashboardData(data)) {
      throw new Error('A API retornou dados de dashboard inválidos.');
    }

    return data;
  } catch (error) {
    if (error instanceof Error && error.message.endsWith('(403).')) {
      session = undefined;
    }

    throw error;
  }
}
