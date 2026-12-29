<?php

declare(strict_types=1);

use FamilyFinance\Config;
use FamilyFinance\Http\Application;

require dirname(__DIR__) . '/vendor/autoload.php';

$config = Config::fromEnvironment();
Application::create($config)->run();
