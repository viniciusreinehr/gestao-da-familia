<?php

declare(strict_types=1);

namespace FamilyFinance\Transactions;

interface TransactionRepository
{
    public function all(int $userId): array;

    public function find(int $userId, int $id): ?array;

    public function create(int $userId, string $payload): int;

    public function update(int $userId, int $id, string $payload): bool;

    public function delete(int $userId, int $id): bool;

    public function restore(int $userId, int $id): bool;
}
