<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Transactions;

use FamilyFinance\Transactions\TransactionRepository;

final class MemoryTransactionRepository implements TransactionRepository
{
    public array $rows = [];

    public function all(int $userId): array
    {
        return array_values(array_filter($this->rows, static fn (array $row): bool => $row['user_id'] === $userId && !$row['deleted']));
    }

    public function find(int $userId, int $id): ?array
    {
        $row = $this->rows[$id] ?? null;
        return $row !== null && $row['user_id'] === $userId && !$row['deleted'] ? $row : null;
    }

    public function create(int $userId, string $payload): int
    {
        $id = count($this->rows) + 1;
        $this->rows[$id] = ['id' => $id, 'user_id' => $userId, 'encrypted_payload' => $payload, 'deleted' => false];
        return $id;
    }

    public function update(int $userId, int $id, string $payload): bool
    {
        if ($this->find($userId, $id) === null) return false;
        $this->rows[$id]['encrypted_payload'] = $payload;
        return true;
    }

    public function delete(int $userId, int $id): bool
    {
        if ($this->find($userId, $id) === null) return false;
        $this->rows[$id]['deleted'] = true;
        return true;
    }

    public function restore(int $userId, int $id): bool
    {
        if (!isset($this->rows[$id]) || $this->rows[$id]['user_id'] !== $userId || !$this->rows[$id]['deleted']) return false;
        $this->rows[$id]['deleted'] = false;
        return true;
    }
}
