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

    public function options(int $userId, string $kind): array;

    public function optionByName(int $userId, string $kind, string $lookup): ?array;

    public function optionById(int $userId, string $kind, string $id): ?array;

    public function createOption(int $userId, string $kind, string $id, string $lookup, string $label, ?string $details = null): void;

    public function updateOption(int $userId, string $kind, string $id, string $lookup, string $label, ?string $details): bool;

    public function deleteOption(int $userId, string $kind, string $id): bool;
}
