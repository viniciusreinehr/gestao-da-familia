<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Http;

use FamilyFinance\Http\DashboardData;
use FamilyFinance\Security\Crypto;
use FamilyFinance\Tests\Transactions\MemoryTransactionRepository;
use FamilyFinance\Transactions\TransactionService;
use PHPUnit\Framework\TestCase;

final class DashboardDataTest extends TestCase
{
    public function testAggregatesRealTransactionsAndPaidAccountsWithoutDoubleCounting(): void
    {
        $service = new TransactionService(new MemoryTransactionRepository(), new Crypto(str_repeat('a', 64)));
        $service->create(1, $this->transaction('income', 500000, '2026-12-01'));
        $service->create(1, $this->transaction('expense', 12500, '2026-12-02'));
        $service->create(2, $this->transaction('income', 999000, '2026-12-01'));
        $account = $service->createAccount(1, ['label' => 'Aluguel', 'amountCents' => 90000, 'dueDate' => '2026-12-05', 'paid' => true, 'paidAt' => '2026-12-06']);
        $service->create(1, $this->transaction('expense', 90000, '2026-12-06', $account['id']));
        $service->createAccount(1, ['label' => 'Energia', 'amountCents' => 15000, 'dueDate' => '2026-12-10', 'paid' => true, 'paidAt' => '2026-12-10']);
        $service->createAccount(1, ['label' => 'Internet', 'amountCents' => 8000, 'dueDate' => '2026-12-15', 'paid' => false]);

        $summary = DashboardData::forPeriod($service, 1, '2026-12');
        self::assertSame('real', $summary['source']);
        self::assertEquals(5000, $summary['income']);
        self::assertEquals(1175, $summary['expenses']);
        self::assertEquals(3825, $summary['balance']);
        self::assertCount(3, $summary['accounts']);
        self::assertCount(6, $summary['evolution']);
        self::assertEquals(1175, $summary['evolution'][5]['expenses']);
        self::assertEquals(0, DashboardData::forPeriod($service, 2, '2026-11')['income']);
    }

    public function testUnpaidAccountsDoNotAffectTotalsAndEmptyMonthsAreZero(): void
    {
        $service = new TransactionService(new MemoryTransactionRepository(), new Crypto(str_repeat('a', 64)));
        $service->createAccount(1, ['label' => 'Internet', 'amountCents' => 8000, 'dueDate' => '2026-12-15', 'paid' => false]);
        $summary = DashboardData::forPeriod($service, 1, '2026-12');

        self::assertEquals(0, $summary['income']);
        self::assertEquals(0, $summary['expenses']);
        self::assertCount(1, $summary['accounts']);
        self::assertSame('Internet', $summary['accounts'][0]['name']);
        self::assertEquals(0, $summary['evolution'][0]['balance']);
    }

    public function testFutureMonthsIncludePlannedTransactionsAndUnpaidAccounts(): void
    {
        $service = new TransactionService(new MemoryTransactionRepository(), new Crypto(str_repeat('a', 64)));
        $future = (new \DateTimeImmutable('first day of +2 months', new \DateTimeZone('America/Sao_Paulo')))->format('Y-m');
        $service->create(1, $this->transaction('income', 500000, $future . '-10'));
        $account = $service->createAccount(1, ['label' => 'Aluguel futuro', 'amountCents' => 90000, 'dueDate' => $future . '-05', 'paid' => false]);
        $service->create(1, $this->transaction('expense', 90000, $future . '-05', $account['id']));
        $service->createAccount(1, ['label' => 'Energia futura', 'amountCents' => 15000, 'dueDate' => $future . '-15', 'paid' => false]);

        $summary = DashboardData::forPeriod($service, 1, $future);
        self::assertTrue($summary['isFuture']);
        self::assertEquals(5000, $summary['income']);
        self::assertEquals(1050, $summary['expenses']);
        self::assertEquals(3950, $summary['balance']);
        self::assertEquals(0, $summary['effectiveIncome']);
        self::assertEquals(5000, $summary['plannedIncome']);
        self::assertEquals(1050, $summary['plannedExpenses']);
        self::assertCount(2, $summary['accounts']);
    }

    public function testMonthlyActualOverridesForecastAndRepeatsWithoutDoubleCounting(): void
    {
        $service = new TransactionService(new MemoryTransactionRepository(), new Crypto(str_repeat('a', 64)));
        $account = $service->createAccount(1, ['label' => 'Energia', 'amountCents' => 15000, 'dueDate' => '2026-12-10', 'paid' => false, 'recurring' => true]);
        $service->saveAccountPayment(1, $account['id'], '2026-12', ['amountCents' => 18500, 'paidAt' => '2026-12-15']);
        $service->create(1, $this->transaction('expense', 12000, '2026-12-15', $account['id']));
        $service->saveAccountPayment(1, $account['id'], '2027-01', ['amountCents' => 21000, 'paidAt' => '2027-01-10']);

        $december = DashboardData::forPeriod($service, 1, '2026-12');
        self::assertEquals(185, $december['expenses']);
        self::assertEquals(0, $december['plannedExpenses']);
        self::assertEquals(150, $december['accounts'][0]['forecastAmount']);
        self::assertEquals(185, $december['accounts'][0]['amount']);
        $january = DashboardData::forPeriod($service, 1, '2027-01');
        self::assertEquals(210, $january['plannedExpenses'] + $january['effectiveExpenses']);
        self::assertEquals('2027-01-10', $january['accounts'][0]['dueDate']);
        $february = DashboardData::forPeriod($service, 1, '2027-02');
        self::assertEquals(150, $february['plannedExpenses']);
        self::assertSame('due_soon', $february['accounts'][0]['status']);
    }

    private function transaction(string $kind, int $amount, string $date, ?string $account = null): array
    {
        return ['kind' => $kind, 'amountCents' => $amount, 'description' => 'Teste', 'category' => 'food', 'date' => $date, 'account' => null, 'accountId' => $account];
    }
}
