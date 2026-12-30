import type { DashboardData } from './api';

export const dashboardData: DashboardData = {
  balance: 1430, income: 3850, expenses: 2420, effectiveIncome: 3850, effectiveExpenses: 2420, effectiveBalance: 1430, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0, isFuture: false, currency: 'BRL', period: '2026-12', source: 'real',
  accounts: [
    { id: 'rent', name: 'Aluguel', category: 'Moradia', amount: 900, status: 'paid', dueDate: '2026-12-05' },
    { id: 'groceries', name: 'Mercado', category: 'Alimentação', amount: 320, status: 'due_today', dueDate: '2026-12-10' },
    { id: 'energy', name: 'Energia', category: 'Contas básicas', amount: 145, status: 'due_soon', dueDate: '2026-12-13' },
    { id: 'internet', name: 'Internet', category: 'Contas básicas', amount: 90, status: 'overdue', dueDate: '2026-12-02' },
  ],
  evolution: [
    { period: '2026-07', income: 3200, expenses: 2650, balance: 550, effectiveIncome: 3200, effectiveExpenses: 2650, effectiveBalance: 550, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0 },
    { period: '2026-08', income: 3400, expenses: 2780, balance: 620, effectiveIncome: 3400, effectiveExpenses: 2780, effectiveBalance: 620, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0 },
    { period: '2026-09', income: 3300, expenses: 2590, balance: 710, effectiveIncome: 3300, effectiveExpenses: 2590, effectiveBalance: 710, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0 },
    { period: '2026-10', income: 3600, expenses: 2780, balance: 820, effectiveIncome: 3600, effectiveExpenses: 2780, effectiveBalance: 820, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0 },
    { period: '2026-11', income: 3750, expenses: 2650, balance: 1100, effectiveIncome: 3750, effectiveExpenses: 2650, effectiveBalance: 1100, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0 },
    { period: '2026-12', income: 3850, expenses: 2420, balance: 1430, effectiveIncome: 3850, effectiveExpenses: 2420, effectiveBalance: 1430, plannedIncome: 0, plannedExpenses: 0, plannedBalance: 0 },
  ],
};
