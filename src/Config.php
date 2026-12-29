<?php

declare(strict_types=1);

namespace FamilyFinance;

use Dotenv\Dotenv;
use InvalidArgumentException;
use PDO;

final readonly class Config
{
    public function __construct(
        public string $appUrl,
        public string $appSecret,
        public string $appEnvironment = 'production',
        public ?string $devOrigin = null,
        public string $dbHost = '127.0.0.1',
        public int $dbPort = 3306,
        public string $dbName = 'family_finance',
        public string $dbUser = 'family_app',
        public string $dbPassword = '',
        public ?string $mailerDsn = null,
        public string $mailFrom = 'no-reply@gestao.local',
    ) {
        if (self::normalizeOrigin($appUrl) !== $appUrl) {
            throw new InvalidArgumentException('APP_URL deve ser uma origem HTTP(S) sem caminho, consulta ou barra final.');
        }

        if (preg_match('/\A[0-9a-fA-F]{64}\z/', $appSecret) !== 1) {
            throw new InvalidArgumentException('APP_SECRET deve conter 64 caracteres hexadecimais (32 bytes).');
        }

        if (!in_array($appEnvironment, ['development', 'testing', 'production'], true)) {
            throw new InvalidArgumentException('APP_ENV deve ser development, testing ou production.');
        }

        if ($devOrigin !== null && ($appEnvironment !== 'development' || self::normalizeOrigin($devOrigin) !== $devOrigin)) {
            throw new InvalidArgumentException('APP_DEV_ORIGIN deve ser uma origem válida e só pode ser usada em desenvolvimento.');
        }

        if ($appEnvironment === 'production' && !str_starts_with($appUrl, 'https://')) {
            throw new InvalidArgumentException('APP_URL deve usar HTTPS em produção.');
        }

        if ($dbPort < 1 || $dbPort > 65535) {
            throw new InvalidArgumentException('DB_PORT deve estar entre 1 e 65535.');
        }

        if (filter_var($mailFrom, FILTER_VALIDATE_EMAIL) === false) {
            throw new InvalidArgumentException('MAIL_FROM deve ser um endereço de e-mail válido.');
        }
    }

    public static function fromEnvironment(): self
    {
        $root = dirname(__DIR__);

        if (is_file($root . '/.env')) {
            Dotenv::createImmutable($root)->safeLoad();
        }

        return new self(
            appUrl: self::env('APP_URL') ?? 'http://localhost:8080',
            appSecret: self::env('APP_SECRET') ?? '',
            appEnvironment: self::env('APP_ENV') ?? 'production',
            devOrigin: self::env('APP_DEV_ORIGIN'),
            dbHost: self::env('DB_HOST') ?? '127.0.0.1',
            dbPort: (int) (self::env('DB_PORT') ?? '3306'),
            dbName: self::env('DB_NAME') ?? 'family_finance',
            dbUser: self::env('DB_USER') ?? 'family_app',
            dbPassword: self::env('DB_PASSWORD') ?? '',
            mailerDsn: self::env('MAILER_DSN'),
            mailFrom: self::env('MAIL_FROM') ?? 'no-reply@gestao.local',
        );
    }

    public static function normalizeOrigin(string $url): ?string
    {
        $parts = parse_url($url);

        if (
            $parts === false || !isset($parts['scheme'], $parts['host'])
            || !in_array(strtolower($parts['scheme']), ['http', 'https'], true)
            || (isset($parts['path']) && $parts['path'] !== '')
            || isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment'])
        ) {
            return null;
        }

        $scheme = strtolower($parts['scheme']);
        $host = strtolower($parts['host']);
        $port = $parts['port'] ?? null;

        if (($scheme === 'http' && $port === 80) || ($scheme === 'https' && $port === 443)) {
            $port = null;
        }

        return $scheme . '://' . $host . ($port === null ? '' : ':' . $port);
    }

    public static function originFromUrl(string $url): ?string
    {
        $parts = parse_url($url);

        if ($parts === false || !isset($parts['scheme'], $parts['host'])) {
            return null;
        }

        return self::normalizeOrigin($parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : ''));
    }

    public function database(): PDO
    {
        return new PDO(
            "mysql:host={$this->dbHost};port={$this->dbPort};dbname={$this->dbName};charset=utf8mb4",
            $this->dbUser,
            $this->dbPassword,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false, \Pdo\Mysql::ATTR_MULTI_STATEMENTS => true],
        );
    }

    private static function env(string $name): ?string
    {
        $value = $_ENV[$name] ?? $_SERVER[$name] ?? getenv($name);

        return is_string($value) && $value !== '' ? $value : null;
    }
}
