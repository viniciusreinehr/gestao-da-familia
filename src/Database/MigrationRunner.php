<?php

declare(strict_types=1);

namespace FamilyFinance\Database;

use PDO;
use RuntimeException;

final readonly class MigrationRunner
{
    public function __construct(private PDO $database, private string $directory)
    {
    }

    /** @return list<string> */
    public function migrate(): array
    {
        $this->database->exec(
            'CREATE TABLE IF NOT EXISTS schema_migrations (
                version VARCHAR(100) NOT NULL PRIMARY KEY,
                applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
        );

        $applied = $this->database->query('SELECT version FROM schema_migrations')->fetchAll(PDO::FETCH_COLUMN);
        $files = glob($this->directory . '/*.sql');

        if ($files === false) {
            throw new RuntimeException('Não foi possível ler as migrations.');
        }

        sort($files, SORT_STRING);
        $pending = [];

        foreach ($files as $file) {
            $version = basename($file);

            if (in_array($version, $applied, true)) {
                continue;
            }

            $sql = file_get_contents($file);

            if ($sql === false || trim($sql) === '') {
                throw new RuntimeException('Migration inválida: ' . $version);
            }

            $this->database->exec($sql);
            $statement = $this->database->prepare('INSERT INTO schema_migrations (version) VALUES (?)');
            $statement->execute([$version]);
            $pending[] = $version;
        }

        return $pending;
    }
}
