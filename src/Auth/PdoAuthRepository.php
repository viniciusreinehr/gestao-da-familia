<?php

declare(strict_types=1);

namespace FamilyFinance\Auth;

use Closure;
use PDO;
use PDOException;

final readonly class PdoAuthRepository implements AuthRepository
{
    public function __construct(private PDO|Closure $database)
    {
    }

    public function findByEmail(string $lookup): ?array
    {
        $statement = $this->database()->prepare('SELECT * FROM users WHERE email_lookup = ?');
        $statement->execute([$lookup]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);

        return $user === false ? null : $user;
    }

    public function createUser(string $lookup, string $email, string $name, string $passwordHash): void
    {
        $statement = $this->database()->prepare('INSERT INTO users (email_lookup, email_encrypted, name_encrypted, password_hash, terms_accepted_at) VALUES (?, ?, ?, ?, UTC_TIMESTAMP())');

        try {
            $statement->execute([$lookup, $email, $name, $passwordHash]);
        } catch (PDOException $exception) {
            if ((int) ($exception->errorInfo[1] ?? 0) === 1062) {
                throw new DuplicateEmail();
            }

            throw $exception;
        }
    }

    public function createSession(int $userId, string $tokenHash, string $expiresAt): void
    {
        $statement = $this->database()->prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
        $statement->execute([$tokenHash, $userId, $expiresAt]);
    }

    public function sessionUser(string $tokenHash): ?array
    {
        $statement = $this->database()->prepare('SELECT u.* FROM auth_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()');
        $statement->execute([$tokenHash]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);

        return $user === false ? null : $user;
    }

    public function deleteSession(string $tokenHash): void
    {
        $statement = $this->database()->prepare('DELETE FROM auth_sessions WHERE token_hash = ?');
        $statement->execute([$tokenHash]);
    }

    public function deleteUserSessions(int $userId): void
    {
        $statement = $this->database()->prepare('DELETE FROM auth_sessions WHERE user_id = ?');
        $statement->execute([$userId]);
    }

    public function replaceReset(int $userId, string $tokenHash, string $expiresAt): void
    {
        $this->database()->beginTransaction();

        try {
            $delete = $this->database()->prepare('DELETE FROM password_resets WHERE user_id = ?');
            $delete->execute([$userId]);
            $insert = $this->database()->prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
            $insert->execute([$tokenHash, $userId, $expiresAt]);
            $this->database()->commit();
        } catch (\Throwable $exception) {
            $this->database()->rollBack();
            throw $exception;
        }
    }

    public function resetExists(string $tokenHash): bool
    {
        $statement = $this->database()->prepare('SELECT 1 FROM password_resets WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP()');
        $statement->execute([$tokenHash]);

        return $statement->fetchColumn() !== false;
    }

    public function consumeReset(string $tokenHash, string $passwordHash): bool
    {
        $this->database()->beginTransaction();

        try {
            $statement = $this->database()->prepare('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP() FOR UPDATE');
            $statement->execute([$tokenHash]);
            $userId = $statement->fetchColumn();

            if ($userId === false) {
                $this->database()->commit();
                return false;
            }

            $statement = $this->database()->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
            $statement->execute([$passwordHash, $userId]);
            $statement = $this->database()->prepare('DELETE FROM password_resets WHERE user_id = ?');
            $statement->execute([$userId]);
            $this->deleteUserSessions((int) $userId);
            $this->database()->commit();

            return true;
        } catch (\Throwable $exception) {
            $this->database()->rollBack();
            throw $exception;
        }
    }

    private function database(): PDO
    {
        return $this->database instanceof Closure ? ($this->database)() : $this->database;
    }
}
