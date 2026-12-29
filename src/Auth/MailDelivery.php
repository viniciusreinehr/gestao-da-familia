<?php

declare(strict_types=1);

namespace FamilyFinance\Auth;

interface MailDelivery
{
    public function isConfigured(): bool;

    public function check(): void;

    public function sendReset(string $email, string $link): void;
}
