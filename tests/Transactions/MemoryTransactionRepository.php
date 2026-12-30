<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Transactions;

use FamilyFinance\Transactions\TransactionRepository;
use FamilyFinance\Transactions\DuplicateOption;

final class MemoryTransactionRepository implements TransactionRepository
{
    public array $rows = [];
    public array $options = [];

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

    public function options(int $userId, string $kind): array
    {
        return array_values(array_filter($this->options, static fn (array $row): bool => $row['user_id'] === $userId && $row['kind'] === $kind));
    }

    public function optionByName(int $userId, string $kind, string $lookup): ?array
    {
        foreach ($this->options as $row) {
            if ($row['user_id'] === $userId && $row['kind'] === $kind && $row['lookup'] === $lookup) return $row;
        }
        return null;
    }

    public function optionById(int $userId, string $kind, string $id): ?array
    {
        foreach ($this->options as $row) {
            if ($row['user_id'] === $userId && $row['kind'] === $kind && $row['id'] === $id) return $row;
        }
        return null;
    }

    public function createOption(int $userId, string $kind, string $id, string $lookup, string $label, ?string $details = null): void
    {
        if ($this->optionByName($userId, $kind, $lookup) !== null) throw new DuplicateOption();
        $this->options[] = ['id' => $id, 'user_id' => $userId, 'kind' => $kind, 'lookup' => $lookup, 'encrypted_label' => $label, 'encrypted_details' => $details];
    }

    public function updateOption(int $userId, string $kind, string $id, string $lookup, string $label, ?string $details): bool
    {
        if ($this->optionById($userId, $kind, $id) === null) return false;
        $existing = $this->optionByName($userId, $kind, $lookup);
        if ($existing !== null && $existing['id'] !== $id) throw new DuplicateOption();
        foreach ($this->options as &$row) {
            if ($row['id'] === $id) $row = array_merge($row, ['lookup' => $lookup, 'encrypted_label' => $label, 'encrypted_details' => $details]);
        }
        return true;
    }

    public function deleteOption(int $userId, string $kind, string $id): bool
    {
        if ($this->optionById($userId, $kind, $id) === null) return false;
        $this->options = array_values(array_filter($this->options, static fn (array $row): bool => $row['id'] !== $id));
        return true;
    }
}
