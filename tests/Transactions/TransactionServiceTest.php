<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Transactions;

use FamilyFinance\Http\ApiException;
use FamilyFinance\Security\Crypto;
use FamilyFinance\Transactions\TransactionService;
use PHPUnit\Framework\TestCase;

final class TransactionServiceTest extends TestCase
{
    private MemoryTransactionRepository $repository;
    private TransactionService $service;

    protected function setUp(): void
    {
        $this->repository = new MemoryTransactionRepository();
        $this->service = new TransactionService($this->repository, new Crypto(str_repeat('a', 64)));
    }

    public function testEncryptsAllUserInputAndScopesByUser(): void
    {
        $item = $this->service->create(1, $this->data());
        $row = $this->repository->rows[$item['id']];

        self::assertSame('Mercado da semana', $item['description']);
        self::assertStringNotContainsString('Mercado', $row['encrypted_payload']);
        self::assertStringNotContainsString('12000', $row['encrypted_payload']);
        self::assertStringNotContainsString('Aluguel', $row['encrypted_payload']);
        self::assertSame($item, $this->service->list(1)['transactions'][0]);
        self::assertSame([], $this->service->list(2)['transactions']);
        try {
            $this->service->update(2, $item['id'], $this->data());
            self::fail('Outro usuário alterou o lançamento.');
        } catch (ApiException $exception) {
            self::assertSame(404, $exception->status);
        }
    }

    public function testEditDeleteAndRestore(): void
    {
        $item = $this->service->create(1, $this->data());
        $updated = $this->service->update(1, $item['id'], array_merge($this->data(), ['amountCents' => 20000]));
        self::assertSame(20000, $updated['amountCents']);
        $this->service->delete(1, $item['id']);
        self::assertSame([], $this->service->list(1)['transactions']);
        self::assertSame($updated, $this->service->restore(1, $item['id']));
    }

    public function testInvalidValuesAndDate(): void
    {
        try {
            $this->service->create(1, array_merge($this->data(), ['amountCents' => 0, 'date' => '2026-02-30', 'category' => 'invalid', 'account' => 123]));
            self::fail('Dados inválidos aceitos.');
        } catch (ApiException $exception) {
            self::assertSame(422, $exception->status);
            self::assertArrayHasKey('amountCents', $exception->errors);
            self::assertArrayHasKey('date', $exception->errors);
            self::assertArrayHasKey('category', $exception->errors);
            self::assertArrayHasKey('account', $exception->errors);
        }
    }

    public function testCustomOptionsAreEncryptedScopedAndReusable(): void
    {
        $category = $this->service->createOption(1, 'category', ['label' => 'Pets']);
        $account = $this->service->createOption(1, 'account', ['label' => 'Conta da família']);
        self::assertStringStartsWith('cat_', $category['id']);
        self::assertStringStartsWith('acc_', $account['id']);
        self::assertStringNotContainsString('Pets', $this->repository->options[0]['encrypted_label']);
        self::assertSame($category, $this->service->createOption(1, 'category', ['label' => ' pets ']));
        self::assertSame('food', $this->service->createOption(1, 'category', ['label' => 'ALIMENTAÇÃO'])['id']);
        self::assertSame([], $this->service->list(2)['accounts']);
        $item = $this->service->create(1, array_merge($this->data(), ['category' => $category['id'], 'accountId' => $account['id'], 'account' => null]));
        self::assertSame('Conta da família', $item['account']);
        self::assertSame($account['id'], $item['accountId']);
        try {
            $this->service->create(2, array_merge($this->data(), ['category' => $category['id']]));
            self::fail('Categoria de outro usuário aceita.');
        } catch (ApiException $exception) {
            self::assertSame(422, $exception->status);
        }
    }

    public function testAccountManagementPreservesOptionsAndEncryptsDetails(): void
    {
        $account = $this->service->createAccount(1, ['label' => 'Aluguel', 'amountCents' => 90000, 'dueDate' => '2026-12-05', 'category' => 'housing', 'paid' => true]);
        self::assertSame('paid', $account['status']);
        self::assertNotNull($account['paidAt']);
        self::assertSame('Aluguel', $this->service->list(1)['accounts'][0]['label']);
        self::assertStringNotContainsString('90000', $this->repository->options[0]['encrypted_details']);
        $updated = $this->service->updateAccount(1, $account['id'], ['label' => 'Aluguel novo', 'amountCents' => 95000, 'dueDate' => '2026-12-05', 'category' => 'housing', 'paid' => false]);
        self::assertSame('Aluguel novo', $updated['label']);
        self::assertSame(95000, $updated['amountCents']);
        self::assertNull($updated['paidAt']);
        self::assertSame([], $this->service->accounts(2)['accounts']);
        $this->service->deleteAccount(1, $account['id']);
        self::assertSame([], $this->service->accounts(1)['accounts']);
    }

    public function testMonthlyPaymentsKeepTheForecastAndSeparateValues(): void
    {
        $account = $this->service->createAccount(1, ['label' => 'Energia', 'amountCents' => 15000, 'dueDate' => '2026-12-10', 'paid' => false]);
        $this->service->saveAccountPayment(1, $account['id'], '2026-12', ['amountCents' => 18500, 'paidAt' => '2026-12-15']);
        $this->service->saveAccountPayment(1, $account['id'], '2027-01', ['amountCents' => 21000, 'paidAt' => '2027-01-10']);
        $saved = $this->service->accounts(1)['accounts'][0];
        self::assertSame(15000, $saved['amountCents']);
        self::assertSame(18500, $saved['payments']['2026-12']['amountCents']);
        self::assertSame(21000, $saved['payments']['2027-01']['amountCents']);
        self::assertTrue($saved['recurring']);
        self::assertStringNotContainsString('18500', $this->repository->options[0]['encrypted_details']);
        $this->service->deleteAccountPayment(1, $account['id'], '2026-12');
        $saved = $this->service->accounts(1)['accounts'][0];
        self::assertArrayNotHasKey('2026-12', $saved['payments']);
        self::assertSame(21000, $saved['payments']['2027-01']['amountCents']);
        try {
            $this->service->saveAccountPayment(2, $account['id'], '2026-12', ['amountCents' => 100]);
            self::fail('Outro usuário alterou o pagamento.');
        } catch (ApiException $exception) {
            self::assertSame(404, $exception->status);
        }
        try {
            $this->service->saveAccountPayment(1, $account['id'], '2026-13', ['amountCents' => 0, 'paidAt' => '2026-02-30']);
            self::fail('Pagamento inválido aceito.');
        } catch (ApiException $exception) {
            self::assertSame(422, $exception->status);
            self::assertArrayHasKey('period', $exception->errors);
        }
    }

    private function data(): array
    {
        return ['kind' => 'expense', 'amountCents' => 12000, 'description' => 'Mercado da semana', 'category' => 'food', 'date' => '2026-12-29', 'account' => 'Aluguel'];
    }
}
