<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Auth;

use FamilyFinance\Auth\AuthService;
use FamilyFinance\Config;
use FamilyFinance\Http\ApiException;
use FamilyFinance\Security\Crypto;
use PHPUnit\Framework\TestCase;

final class AuthServiceTest extends TestCase
{
    private MemoryAuthRepository $repository;
    private MemoryMailDelivery $mail;
    private AuthService $service;

    protected function setUp(): void
    {
        $this->repository = new MemoryAuthRepository();
        $this->mail = new MemoryMailDelivery();
        $config = new Config('http://localhost:8080', str_repeat('a', 64), 'testing');
        $this->service = new AuthService($this->repository, new Crypto($config->appSecret), $config, $this->mail);
    }

    public function testRegistrationEncryptsPersonalDataAndDoesNotRevealDuplicates(): void
    {
        $first = $this->service->register($this->registration());
        $second = $this->service->register($this->registration());
        $stored = $this->repository->users[0];

        self::assertSame($first, $second);
        self::assertCount(1, $this->repository->users);
        self::assertStringNotContainsString('Maria', $stored['name_encrypted']);
        self::assertStringNotContainsString('maria@example.com', $stored['email_encrypted']);
        self::assertSame(32, strlen($stored['email_lookup']));
        self::assertTrue(password_verify('senha-segura', $stored['password_hash']));
        self::assertStringNotContainsString('senha-segura', $stored['password_hash']);
        self::assertSame('Maria', $this->service->current($this->service->login(['email' => 'MARIA@example.com', 'password' => 'senha-segura']))['name']);
    }

    public function testLoginFailureLogoutAndSessionExpiry(): void
    {
        $this->service->register($this->registration());
        try {
            $this->service->login(['email' => 'maria@example.com', 'password' => 'incorreta']);
            self::fail('Senha incorreta aceita.');
        } catch (ApiException $exception) {
            self::assertSame(401, $exception->status);
            self::assertSame('E-mail ou senha incorretos.', $exception->getMessage());
        }

        $token = $this->service->login(['email' => 'maria@example.com', 'password' => 'senha-segura']);
        self::assertNotNull($this->service->current($token));
        $this->service->logout($token);
        self::assertNull($this->service->current($token));
    }

    public function testRecoveryDoesNotDiscloseAccountsAndTokenIsSingleUse(): void
    {
        $this->service->register($this->registration());
        $session = $this->service->login(['email' => 'maria@example.com', 'password' => 'senha-segura']);
        $first = $this->service->forgot(['email' => 'maria@example.com']);
        $second = $this->service->forgot(['email' => 'unknown@example.com']);
        self::assertSame($first, $second);
        self::assertCount(1, $this->mail->sent);
        self::assertSame('maria@example.com', $this->mail->sent[0]['email']);
        $token = explode('#token=', $this->mail->sent[0]['link'])[1];
        self::assertTrue($this->service->validReset($token));
        self::assertFalse($this->service->validReset('invalid'));
        self::assertArrayNotHasKey($token, $this->repository->resets);
        self::assertSame('Senha alterada com sucesso. Entre com sua nova senha.', $this->service->reset(['token' => $token, 'password' => 'nova-senha', 'confirmPassword' => 'nova-senha']));
        self::assertFalse($this->service->validReset($token));
        self::assertNull($this->service->current($session));
        self::assertNotNull($this->service->login(['email' => 'maria@example.com', 'password' => 'nova-senha']));

        try {
            $this->service->reset(['token' => $token, 'password' => 'outra-senha', 'confirmPassword' => 'outra-senha']);
            self::fail('Token reutilizado.');
        } catch (ApiException $exception) {
            self::assertSame(400, $exception->status);
        }
    }

    public function testInvalidFormsAndUnavailableMail(): void
    {
        try {
            $this->service->register(array_merge($this->registration(), ['confirmPassword' => 'outro', 'acceptTerms' => false]));
            self::fail('Cadastro inválido aceito.');
        } catch (ApiException $exception) {
            self::assertSame(422, $exception->status);
            self::assertArrayHasKey('confirmPassword', $exception->errors);
            self::assertArrayHasKey('acceptTerms', $exception->errors);
        }

        $this->mail->configured = false;
        try {
            $this->service->forgot(['email' => 'maria@example.com']);
            self::fail('E-mail indisponível aceito.');
        } catch (ApiException $exception) {
            self::assertSame(503, $exception->status);
        }
    }

    private function registration(): array
    {
        return ['name' => 'Maria', 'email' => 'maria@example.com', 'password' => 'senha-segura', 'confirmPassword' => 'senha-segura', 'acceptTerms' => true];
    }
}
