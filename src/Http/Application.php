<?php

declare(strict_types=1);

namespace FamilyFinance\Http;

use FamilyFinance\Auth\AuthService;
use FamilyFinance\Auth\PdoAuthRepository;
use FamilyFinance\Auth\SmtpMailDelivery;
use FamilyFinance\Config;
use FamilyFinance\Security\Crypto;
use FamilyFinance\Transactions\PdoTransactionRepository;
use FamilyFinance\Transactions\TransactionService;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\App;
use Slim\Exception\HttpException;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ResponseFactory;
use Slim\Psr7\Factory\StreamFactory;
use Throwable;

final class Application
{
    public static function create(Config $config, ?AuthService $auth = null, ?TransactionService $transactions = null): App
    {
        $app = AppFactory::create();
        $app->addBodyParsingMiddleware();
        $app->addRoutingMiddleware();
        $errorMiddleware = $app->addErrorMiddleware($config->appEnvironment === 'development', true, true);
        $errorMiddleware->setDefaultErrorHandler(static function (Request $request, Throwable $exception, bool $display, bool $log, bool $details) use ($app): Response {
            $status = $exception instanceof ApiException ? $exception->status : ($exception instanceof HttpException ? $exception->getCode() : 500);

            if ($status >= 500) {
                error_log((string) $exception);
            }

            $message = $exception instanceof ApiException ? $exception->getMessage() : ($status === 404 ? 'Recurso não encontrado.' : ($status === 405 ? 'Método não permitido.' : 'Erro interno do servidor.'));
            $response = $app->getResponseFactory()->createResponse($status);
            $payload = ['error' => $message];
            if ($exception instanceof ApiException && $exception->errors !== []) {
                $payload['errors'] = $exception->errors;
            }
            $response->getBody()->write(json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));

            return $response->withHeader('Content-Type', 'application/json');
        });

        $authorization = new FrontendAuthorization($config);
        $database = static function () use ($config): \PDO {
            static $database;
            return $database ??= $config->database();
        };
        $auth ??= new AuthService(new PdoAuthRepository($database), new Crypto($config->appSecret), $config, new SmtpMailDelivery($config));
        $transactions ??= new TransactionService(new PdoTransactionRepository($database), new Crypto($config->appSecret));
        $app->group('/api', static function ($group) use ($authorization, $auth, $transactions): void {
            $group->get('/session', static function (Request $request, Response $response) use ($authorization): Response {
                $session = $authorization->session($request);
                $isNew = $session === null;

                if ($session === null) {
                    $session = bin2hex(random_bytes(32));
                }

                $response->getBody()->write(json_encode(['csrfToken' => $authorization->token($session)], JSON_THROW_ON_ERROR));
                $response = $response->withHeader('Content-Type', 'application/json');

                return $isNew ? $response->withHeader('Set-Cookie', $authorization->sessionCookie($session)) : $response;
            });

            $group->get('/dashboard', static function (Request $request, Response $response) use ($auth, $authorization, $transactions): Response {
                $user = $auth->current($authorization->authToken($request));
                if ($user === null) {
                    throw new ApiException(401, 'Entre na sua conta para acessar o dashboard.');
                }

                $params = $request->getQueryParams();
                $period = $params['period'] ?? null;

                if (array_key_exists('period', $params) && !is_string($period)) {
                    throw new ApiException(422, 'Selecione um mês disponível.', ['period' => 'Mês indisponível.']);
                }

                return self::json($response, DashboardData::forPeriod($transactions, $user['id'], $period));
            });

            $group->post('/auth/register', static function (Request $request, Response $response) use ($auth): Response {
                return self::json($response, ['message' => $auth->register(self::data($request))]);
            });

            $group->post('/auth/login', static function (Request $request, Response $response) use ($auth, $authorization): Response {
                $token = $auth->login(self::data($request));

                return self::json($response, ['user' => $auth->current($token)])
                    ->withHeader('Set-Cookie', $authorization->authCookie($token, AuthService::SESSION_SECONDS));
            });

            $group->get('/auth/me', static function (Request $request, Response $response) use ($auth, $authorization): Response {
                return self::json($response, ['user' => $auth->current($authorization->authToken($request))]);
            });

            $group->post('/auth/logout', static function (Request $request, Response $response) use ($auth, $authorization): Response {
                $auth->logout($authorization->authToken($request));

                return self::json($response, ['message' => 'Você saiu da sua conta.'])
                    ->withHeader('Set-Cookie', $authorization->authCookie('', 0));
            });

            $group->post('/auth/forgot-password', static function (Request $request, Response $response) use ($auth): Response {
                return self::json($response, ['message' => $auth->forgot(self::data($request))]);
            });

            $group->post('/auth/reset/validate', static function (Request $request, Response $response) use ($auth): Response {
                $data = self::data($request);

                return self::json($response, ['valid' => $auth->validReset(is_string($data['token'] ?? null) ? $data['token'] : null)]);
            });

            $group->post('/auth/reset', static function (Request $request, Response $response) use ($auth): Response {
                return self::json($response, ['message' => $auth->reset(self::data($request))]);
            });

            $group->get('/transactions', static function (Request $request, Response $response) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->list(self::user($request, $auth, $authorization)['id']));
            });

            $group->post('/transaction-options/{kind:category|account}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->createOption(self::user($request, $auth, $authorization)['id'], $args['kind'], self::data($request)));
            });

            $group->get('/accounts', static function (Request $request, Response $response) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->accounts(self::user($request, $auth, $authorization)['id']));
            });

            $group->post('/accounts', static function (Request $request, Response $response) use ($auth, $authorization, $transactions): Response {
                return self::json($response->withStatus(201), $transactions->createAccount(self::user($request, $auth, $authorization)['id'], self::data($request)));
            });

            $group->put('/accounts/{id:[a-zA-Z0-9_]+}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->updateAccount(self::user($request, $auth, $authorization)['id'], $args['id'], self::data($request)));
            });

            $group->delete('/accounts/{id:[a-zA-Z0-9_]+}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                $transactions->deleteAccount(self::user($request, $auth, $authorization)['id'], $args['id']);

                return self::json($response, ['message' => 'Conta excluída.']);
            });

            $group->put('/accounts/{id:[a-zA-Z0-9_]+}/payments/{period:[0-9]{4}-[0-9]{2}}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->saveAccountPayment(self::user($request, $auth, $authorization)['id'], $args['id'], $args['period'], self::data($request)));
            });

            $group->delete('/accounts/{id:[a-zA-Z0-9_]+}/payments/{period:[0-9]{4}-[0-9]{2}}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->deleteAccountPayment(self::user($request, $auth, $authorization)['id'], $args['id'], $args['period']));
            });

            $group->post('/transactions', static function (Request $request, Response $response) use ($auth, $authorization, $transactions): Response {
                return self::json($response->withStatus(201), $transactions->create(self::user($request, $auth, $authorization)['id'], self::data($request)));
            });

            $group->put('/transactions/{id:[0-9]+}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->update(self::user($request, $auth, $authorization)['id'], (int) $args['id'], self::data($request)));
            });

            $group->delete('/transactions/{id:[0-9]+}', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                $transactions->delete(self::user($request, $auth, $authorization)['id'], (int) $args['id']);

                return self::json($response, ['message' => 'Lançamento excluído.']);
            });

            $group->post('/transactions/{id:[0-9]+}/restore', static function (Request $request, Response $response, array $args) use ($auth, $authorization, $transactions): Response {
                return self::json($response, $transactions->restore(self::user($request, $auth, $authorization)['id'], (int) $args['id']));
            });

            $group->any('[/{path:.*}]', static function (Request $request, Response $response): Response {
                $response->getBody()->write(json_encode(['error' => 'Recurso não encontrado.'], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));

                return $response->withStatus(404)->withHeader('Content-Type', 'application/json');
            });
        })->add($authorization)->add(static function (Request $request, $handler): Response {
            $response = $handler->handle($request);

            return $response->withHeader('Cache-Control', 'no-store')->withHeader('Vary', 'Origin, Referer, Sec-Fetch-Site');
        });

        $app->get('/{path:.*}', static function (Request $request, Response $response): Response {
            $path = $request->getUri()->getPath();

            if (str_starts_with($path, '/assets/')) {
                return $response->withStatus(404);
            }

            $index = dirname(__DIR__, 2) . '/public/index.html';

            if (!is_file($index)) {
                $response->getBody()->write('Front não compilado. Execute npm run build ou docker compose up --build.');

                return $response->withStatus(503)->withHeader('Content-Type', 'text/plain; charset=utf-8')->withHeader('Cache-Control', 'no-store');
            }

            return (new ResponseFactory())->createResponse()
                ->withBody((new StreamFactory())->createStreamFromFile($index))
                ->withHeader('Content-Type', 'text/html; charset=utf-8')
                ->withHeader('Cache-Control', 'no-store');
        });

        return $app;
    }

    private static function data(Request $request): array
    {
        $data = $request->getParsedBody();

        if (!is_array($data)) {
            throw new ApiException(400, 'Envie os dados no formato JSON.');
        }

        return $data;
    }

    private static function user(Request $request, AuthService $auth, FrontendAuthorization $authorization): array
    {
        $user = $auth->current($authorization->authToken($request));

        if ($user === null) throw new ApiException(401, 'Entre na sua conta para continuar.');

        return $user;
    }

    private static function json(Response $response, array $data): Response
    {
        $response->getBody()->write(json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));

        return $response->withHeader('Content-Type', 'application/json');
    }
}
