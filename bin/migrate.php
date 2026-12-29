<?php

declare(strict_types=1);

use FamilyFinance\Config;
use FamilyFinance\Database\MigrationRunner;

require dirname(__DIR__) . '/vendor/autoload.php';

try {
    $config = Config::fromEnvironment();
    $runner = new MigrationRunner($config->database(), dirname(__DIR__) . '/migrations');

    foreach ($runner->migrate() as $migration) {
        echo 'Aplicada: ' . $migration . PHP_EOL;
    }

    echo 'Migrations concluídas.' . PHP_EOL;
} catch (Throwable $exception) {
    fwrite(STDERR, $exception->getMessage() . PHP_EOL);
    exit(1);
}
