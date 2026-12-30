<?php

declare(strict_types=1);

namespace FamilyFinance\Security;

use InvalidArgumentException;
use RuntimeException;

final readonly class Crypto
{
    private const string VERSION = "\x01";
    private const int NONCE_LENGTH = 12;
    private const int TAG_LENGTH = 16;

    private string $key;

    public function __construct(string $secret)
    {
        if (preg_match('/\A[0-9a-fA-F]{64}\z/', $secret) !== 1) {
            throw new InvalidArgumentException('O segredo deve conter 64 caracteres hexadecimais.');
        }

        $this->key = hex2bin($secret);
    }

    public function encrypt(string $plaintext, string $context): string
    {
        $nonce = random_bytes(self::NONCE_LENGTH);
        $tag = '';
        $ciphertext = openssl_encrypt(
            $plaintext,
            'aes-256-gcm',
            $this->key,
            OPENSSL_RAW_DATA,
            $nonce,
            $tag,
            $this->associatedData($context),
            self::TAG_LENGTH,
        );

        if ($ciphertext === false || strlen($tag) !== self::TAG_LENGTH) {
            throw new RuntimeException('Não foi possível criptografar os dados.');
        }

        return self::VERSION . $nonce . $tag . $ciphertext;
    }

    public function decrypt(string $payload, string $context): string
    {
        $headerLength = 1 + self::NONCE_LENGTH + self::TAG_LENGTH;

        if (strlen($payload) < $headerLength || $payload[0] !== self::VERSION) {
            throw new RuntimeException('Formato de dados criptografados inválido.');
        }

        $nonce = substr($payload, 1, self::NONCE_LENGTH);
        $tag = substr($payload, 1 + self::NONCE_LENGTH, self::TAG_LENGTH);
        $ciphertext = substr($payload, $headerLength);
        $plaintext = openssl_decrypt(
            $ciphertext,
            'aes-256-gcm',
            $this->key,
            OPENSSL_RAW_DATA,
            $nonce,
            $tag,
            $this->associatedData($context),
        );

        if ($plaintext === false) {
            throw new RuntimeException('Não foi possível autenticar os dados criptografados.');
        }

        return $plaintext;
    }

    public function lookup(string $value, string $context): string
    {
        return hash_hmac('sha256', $this->associatedData($context) . ':' . $value, $this->key, true);
    }

    private function associatedData(string $context): string
    {
        if ($context === '') {
            throw new InvalidArgumentException('O contexto de criptografia é obrigatório.');
        }

        return 'family-finance:v1:' . $context;
    }
}
