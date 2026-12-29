<?php

declare(strict_types=1);

namespace FamilyFinance\Transactions;

use Closure;
use PDO;

final readonly class PdoTransactionRepository implements TransactionRepository
{
    public function __construct(private PDO|Closure $database)
    {
    }

    public function all(int $userId): array
    {
        $statement = $this->database()->prepare('SELECT id, user_id, encrypted_payload FROM transactions WHERE user_id = ? AND deleted_at IS NULL ORDER BY created_at DESC, id DESC');
        $statement->execute([$userId]);

        return $statement->fetchAll(PDO::FETCH_ASSOC);
    }

    public function find(int $userId, int $id): ?array
    {
        $statement = $this->database()->prepare('SELECT id, user_id, encrypted_payload FROM transactions WHERE user_id = ? AND id = ? AND deleted_at IS NULL');
        $statement->execute([$userId, $id]);
        $row = $statement->fetch(PDO::FETCH_ASSOC);

        return $row === false ? null : $row;
    }

    public function create(int $userId, string $payload): int
    {
        $statement = $this->database()->prepare('INSERT INTO transactions (user_id, encrypted_payload) VALUES (?, ?)');
        $statement->execute([$userId, $payload]);

        return (int) $this->database()->lastInsertId();
    }

    public function update(int $userId, int $id, string $payload): bool
    {
        $statement = $this->database()->prepare('UPDATE transactions SET encrypted_payload = ? WHERE user_id = ? AND id = ? AND deleted_at IS NULL');
        $statement->execute([$payload, $userId, $id]);

        return $statement->rowCount() > 0;
    }

    public function delete(int $userId, int $id): bool
    {
        $statement = $this->database()->prepare('UPDATE transactions SET deleted_at = UTC_TIMESTAMP() WHERE user_id = ? AND id = ? AND deleted_at IS NULL');
        $statement->execute([$userId, $id]);

        return $statement->rowCount() > 0;
    }

    public function restore(int $userId, int $id): bool
    {
        $statement = $this->database()->prepare('UPDATE transactions SET deleted_at = NULL WHERE user_id = ? AND id = ? AND deleted_at IS NOT NULL');
        $statement->execute([$userId, $id]);

        return $statement->rowCount() > 0;
    }

    private function database(): PDO
    {
        return $this->database instanceof Closure ? ($this->database)() : $this->database;
    }
}
