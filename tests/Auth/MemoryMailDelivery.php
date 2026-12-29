<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Auth;

use FamilyFinance\Auth\MailDelivery;

final class MemoryMailDelivery implements MailDelivery
{
    public array $sent = [];
    public bool $configured = true;

    public function isConfigured(): bool
    {
        return $this->configured;
    }

    public function check(): void
    {
    }

    public function sendReset(string $email, string $link): void
    {
        $this->sent[] = ['email' => $email, 'link' => $link];
    }
}
