<?php

declare(strict_types=1);

namespace FamilyFinance\Http;

use DateTimeImmutable;
use DateTimeZone;
use FamilyFinance\Transactions\TransactionService;

final class DashboardData
{
    public static function forPeriod(TransactionService $service, int $userId, ?string $period): array
    {
        $today = (new DateTimeImmutable('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        $current = substr($today, 0, 7);
        $period ??= $current;
        $future = $period > $current;

        if (!preg_match('/\A(\d{4})-(\d{2})\z/', $period, $parts) || !checkdate((int) $parts[2], 1, (int) $parts[1])) {
            throw new ApiException(422, 'Selecione um mês válido.', ['period' => 'Mês inválido.']);
        }

        $transactions = $service->list($userId);
        $accounts = $service->accounts($userId);
        $categories = array_column($accounts['categories'], 'label', 'id');
        $months = [];
        $date = DateTimeImmutable::createFromFormat('!Y-m', $period);

        for ($index = 5; $index >= 0; $index--) {
            $month = $date->modify("-{$index} months")->format('Y-m');
            $months[$month] = self::emptyMonth($month);
        }

        $allMonths = $months;
        $allMonths[$period] ??= self::emptyMonth($period);

        foreach ($transactions['transactions'] as $transaction) {
            $month = substr($transaction['date'], 0, 7);
            $allMonths[$month] ??= self::emptyMonth($month);
            $type = $transaction['date'] > $today ? 'planned' : 'effective';
            $allMonths[$month][$type . ($transaction['kind'] === 'income' ? 'Income' : 'Expenses')] += $transaction['amountCents'];
        }

        $visibleAccounts = [];
        foreach ($accounts['accounts'] as $account) {
            $due = $account['dueDate'];
            $effective = $account['paid'] ? ($account['paidAt'] ?? $due) : null;
            $effectiveMonth = $effective === null ? null : substr($effective, 0, 7);
            $accountMonth = $account['paid'] ? $effectiveMonth : ($due === null ? null : substr($due, 0, 7));

            if ($accountMonth !== null && $account['amountCents'] !== null && ($account['paid'] || $due >= $today)) {
                $linked = 0;
                foreach ($transactions['transactions'] as $transaction) {
                    if ($transaction['kind'] === 'expense' && $transaction['accountId'] === $account['id'] && substr($transaction['date'], 0, 7) === $accountMonth) {
                        $linked += $transaction['amountCents'];
                    }
                }

                $allMonths[$accountMonth] ??= self::emptyMonth($accountMonth);
                $type = $account['paid'] && $effective !== null && $effective <= $today ? 'effective' : 'planned';
                $allMonths[$accountMonth][$type . 'Expenses'] += max(0, $account['amountCents'] - $linked);
            }

            $visible = ($due !== null && substr($due, 0, 7) === $period)
                || ($account['paid'] && $effectiveMonth === $period)
                || (!$account['paid'] && $period === $current && ($due === null || $due < $period . '-01'));

            if ($visible) {
                $visibleAccounts[] = [
                    'id' => $account['id'],
                    'name' => $account['label'],
                    'category' => $account['category'] === null ? 'Sem categoria' : ($categories[$account['category']] ?? 'Sem categoria'),
                    'amount' => $account['amountCents'] === null ? null : $account['amountCents'] / 100,
                    'status' => $account['paid'] && $effective !== null && $effective > $today ? 'due_soon' : $account['status'],
                    'dueDate' => $due,
                ];
            }
        }

        usort($visibleAccounts, static fn (array $a, array $b): int => ($a['dueDate'] ?? '9999-12-31') <=> ($b['dueDate'] ?? '9999-12-31'));
        $evolution = [];
        foreach ($months as $month => $empty) {
            $values = $allMonths[$month] ?? $empty;
            $evolution[] = self::amounts(self::totals($values, $month > $current));
        }

        $selected = self::totals($allMonths[$period], $future);

        return self::amounts($selected) + [
            'currency' => 'BRL',
            'period' => $period,
            'source' => 'real',
            'isFuture' => $future,
            'accounts' => $visibleAccounts,
            'evolution' => $evolution,
        ];
    }

    private static function emptyMonth(string $period): array
    {
        return ['period' => $period, 'effectiveIncome' => 0, 'effectiveExpenses' => 0, 'plannedIncome' => 0, 'plannedExpenses' => 0];
    }

    private static function totals(array $values, bool $future): array
    {
        $values['effectiveBalance'] = $values['effectiveIncome'] - $values['effectiveExpenses'];
        $values['plannedBalance'] = $values['plannedIncome'] - $values['plannedExpenses'];
        $values['income'] = $values['effectiveIncome'] + ($future ? $values['plannedIncome'] : 0);
        $values['expenses'] = $values['effectiveExpenses'] + ($future ? $values['plannedExpenses'] : 0);
        $values['balance'] = $values['income'] - $values['expenses'];

        return $values;
    }

    private static function amounts(array $values): array
    {
        foreach (['income', 'expenses', 'balance', 'effectiveIncome', 'effectiveExpenses', 'effectiveBalance', 'plannedIncome', 'plannedExpenses', 'plannedBalance'] as $key) $values[$key] /= 100;

        return $values;
    }
}
