<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Security;

use FamilyFinance\Security\Crypto;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class CryptoTest extends TestCase
{
    public function testEncryptsWithoutExposingPlaintextAndUsesRandomNonces(): void
    {
        $crypto = new Crypto(str_repeat('a', 64));
        $first = $crypto->encrypt('Maria da Silva', 'record:person');
        $second = $crypto->encrypt('Maria da Silva', 'record:person');

        self::assertNotSame($first, $second);
        self::assertStringNotContainsString('Maria da Silva', $first);
        self::assertSame('Maria da Silva', $crypto->decrypt($first, 'record:person'));
        self::assertSame('', $crypto->decrypt($crypto->encrypt('', 'record:person'), 'record:person'));
    }

    public function testRejectsTamperingWrongContextAndWrongSecret(): void
    {
        $crypto = new Crypto(str_repeat('a', 64));
        $payload = $crypto->encrypt('dados', 'record:person');
        $modified = $payload;
        $modified[strlen($modified) - 1] = chr(ord($modified[strlen($modified) - 1]) ^ 1);

        foreach ([
            [$crypto, $modified, 'record:person'],
            [$crypto, $payload, 'record:other'],
            [new Crypto(str_repeat('b', 64)), $payload, 'record:person'],
            [$crypto, 'invalid', 'record:person'],
        ] as [$instance, $value, $context]) {
            try {
                $instance->decrypt($value, $context);
                self::fail('Dados inválidos foram aceitos.');
            } catch (RuntimeException) {
                self::addToAssertionCount(1);
            }
        }
    }
}
