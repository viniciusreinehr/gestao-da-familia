<?php

declare(strict_types=1);

namespace FamilyFinance\Auth;

interface AuthRepository
{
    public function findByEmail(string $lookup): ?array;

    public function createUser(string $lookup, string $email, string $name, string $passwordHash): void;

    public function createSession(int $userId, string $tokenHash, string $expiresAt): void;

    public function sessionUser(string $tokenHash): ?array;

    public function deleteSession(string $tokenHash): void;

    public function deleteUserSessions(int $userId): void;

    public function replaceReset(int $userId, string $tokenHash, string $expiresAt): void;

    public function resetExists(string $tokenHash): bool;

    public function consumeReset(string $tokenHash, string $passwordHash): bool;
}
