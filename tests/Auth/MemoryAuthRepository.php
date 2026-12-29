<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Auth;

use FamilyFinance\Auth\AuthRepository;
use FamilyFinance\Auth\DuplicateEmail;

final class MemoryAuthRepository implements AuthRepository
{
    public array $users = [];
    public array $sessions = [];
    public array $resets = [];

    public function findByEmail(string $lookup): ?array
    {
        foreach ($this->users as $user) {
            if ($user['email_lookup'] === $lookup) return $user;
        }

        return null;
    }

    public function createUser(string $lookup, string $email, string $name, string $passwordHash): void
    {
        if ($this->findByEmail($lookup) !== null) throw new DuplicateEmail();
        $this->users[] = ['id' => count($this->users) + 1, 'email_lookup' => $lookup, 'email_encrypted' => $email, 'name_encrypted' => $name, 'password_hash' => $passwordHash];
    }

    public function createSession(int $userId, string $tokenHash, string $expiresAt): void
    {
        $this->sessions[$tokenHash] = ['user_id' => $userId, 'expires_at' => $expiresAt];
    }

    public function sessionUser(string $tokenHash): ?array
    {
        $session = $this->sessions[$tokenHash] ?? null;
        if ($session === null || $session['expires_at'] <= gmdate('Y-m-d H:i:s')) return null;

        foreach ($this->users as $user) {
            if ($user['id'] === $session['user_id']) return $user;
        }

        return null;
    }

    public function deleteSession(string $tokenHash): void
    {
        unset($this->sessions[$tokenHash]);
    }

    public function deleteUserSessions(int $userId): void
    {
        foreach ($this->sessions as $hash => $session) {
            if ($session['user_id'] === $userId) unset($this->sessions[$hash]);
        }
    }

    public function replaceReset(int $userId, string $tokenHash, string $expiresAt): void
    {
        foreach ($this->resets as $hash => $reset) {
            if ($reset['user_id'] === $userId) unset($this->resets[$hash]);
        }

        $this->resets[$tokenHash] = ['user_id' => $userId, 'expires_at' => $expiresAt];
    }

    public function resetExists(string $tokenHash): bool
    {
        return isset($this->resets[$tokenHash]) && $this->resets[$tokenHash]['expires_at'] > gmdate('Y-m-d H:i:s');
    }

    public function consumeReset(string $tokenHash, string $passwordHash): bool
    {
        if (!$this->resetExists($tokenHash)) return false;
        $userId = $this->resets[$tokenHash]['user_id'];

        foreach ($this->users as &$user) {
            if ($user['id'] === $userId) $user['password_hash'] = $passwordHash;
        }

        unset($user);
        $this->deleteUserSessions($userId);
        foreach ($this->resets as $hash => $reset) {
            if ($reset['user_id'] === $userId) unset($this->resets[$hash]);
        }

        return true;
    }
}
