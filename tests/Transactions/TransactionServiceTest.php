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

    private function data(): array
    {
        return ['kind' => 'expense', 'amountCents' => 12000, 'description' => 'Mercado da semana', 'category' => 'food', 'date' => '2026-12-29', 'account' => 'Aluguel'];
    }
}
