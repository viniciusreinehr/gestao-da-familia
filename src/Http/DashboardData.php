<?php

declare(strict_types=1);

namespace FamilyFinance\Http;

final class DashboardData
{
    private const array MONTHS = [
        '2026-07' => [3200, 2650],
        '2026-08' => [3400, 2780],
        '2026-09' => [3300, 2590],
        '2026-10' => [3600, 2780],
        '2026-11' => [3750, 2650],
        '2026-12' => [3850, 2420],
    ];

    public static function forPeriod(?string $period): array
    {
        $period ??= '2026-12';

        if (!isset(self::MONTHS[$period])) {
            throw new ApiException(422, 'Selecione um mês disponível.', ['period' => 'Mês indisponível.']);
        }

        [$income, $expenses] = self::MONTHS[$period];
        $evolution = [];

        foreach (self::MONTHS as $month => [$monthIncome, $monthExpenses]) {
            $evolution[] = ['period' => $month, 'income' => $monthIncome, 'expenses' => $monthExpenses, 'balance' => $monthIncome - $monthExpenses];
        }

        $accounts = [
            ['id' => 'rent', 'name' => 'Aluguel', 'category' => 'Moradia', 'amount' => 900, 'status' => 'paid', 'dueDate' => $period . '-05'],
            ['id' => 'groceries', 'name' => 'Mercado', 'category' => 'Alimentação', 'amount' => 320, 'status' => $period === '2026-12' ? 'due_today' : 'paid', 'dueDate' => $period . '-10'],
            ['id' => 'energy', 'name' => 'Energia', 'category' => 'Contas básicas', 'amount' => 145, 'status' => $period === '2026-12' ? 'due_soon' : 'paid', 'dueDate' => $period . '-13'],
            ['id' => 'internet', 'name' => 'Internet', 'category' => 'Contas básicas', 'amount' => 90, 'status' => $period === '2026-12' ? 'overdue' : 'paid', 'dueDate' => $period . '-02'],
        ];

        return [
            'balance' => $income - $expenses,
            'income' => $income,
            'expenses' => $expenses,
            'currency' => 'BRL',
            'period' => $period,
            'source' => 'mock',
            'accounts' => $accounts,
            'evolution' => $evolution,
        ];
    }
}
