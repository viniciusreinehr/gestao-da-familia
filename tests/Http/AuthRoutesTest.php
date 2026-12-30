<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Http;

use FamilyFinance\Auth\AuthService;
use FamilyFinance\Config;
use FamilyFinance\Http\Application;
use FamilyFinance\Http\FrontendAuthorization;
use FamilyFinance\Security\Crypto;
use FamilyFinance\Transactions\TransactionService;
use FamilyFinance\Tests\Auth\MemoryAuthRepository;
use FamilyFinance\Tests\Auth\MemoryMailDelivery;
use FamilyFinance\Tests\Transactions\MemoryTransactionRepository;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Slim\Psr7\Factory\ServerRequestFactory;

final class AuthRoutesTest extends TestCase
{
    private Config $config;
    private MemoryMailDelivery $mail;
    private \Slim\App $app;

    protected function setUp(): void
    {
        $this->config = new Config('https://family.example', str_repeat('a', 64), 'testing');
        $this->mail = new MemoryMailDelivery();
        $auth = new AuthService(new MemoryAuthRepository(), new Crypto($this->config->appSecret), $this->config, $this->mail);
        $this->app = Application::create($this->config, $auth, new TransactionService(new MemoryTransactionRepository(), new Crypto($this->config->appSecret)));
    }

    public function testAuthFlowAndDashboardGuard(): void
    {
        $session = $this->app->handle($this->request('GET', '/api/session'));
        preg_match('/family_session=([0-9a-f]{64})/', $session->getHeaderLine('Set-Cookie'), $matches);
        $csrf = $this->json($session)['csrfToken'];
        $cookies = [FrontendAuthorization::SESSION_COOKIE => $matches[1]];

        self::assertSame(403, $this->app->handle($this->request('POST', '/api/auth/register', [], $cookies))->getStatusCode());
        $register = $this->app->handle($this->request('POST', '/api/auth/register', [
            'name' => 'Maria', 'email' => 'maria@example.com', 'password' => 'senha-segura', 'confirmPassword' => 'senha-segura', 'acceptTerms' => true,
        ], $cookies, $csrf));
        self::assertSame(200, $register->getStatusCode());
        self::assertArrayHasKey('message', $this->json($register));

        $login = $this->app->handle($this->request('POST', '/api/auth/login', ['email' => 'maria@example.com', 'password' => 'senha-segura'], $cookies, $csrf));
        self::assertSame(200, $login->getStatusCode());
        self::assertStringContainsString('HttpOnly; SameSite=Strict; Max-Age=604800; Secure', $login->getHeaderLine('Set-Cookie'));
        preg_match('/family_auth=([0-9a-f]{64})/', $login->getHeaderLine('Set-Cookie'), $authCookie);
        $cookies[FrontendAuthorization::AUTH_COOKIE] = $authCookie[1];

        $me = $this->app->handle($this->request('GET', '/api/auth/me', [], $cookies, $csrf));
        self::assertSame('Maria', $this->json($me)['user']['name']);
        $dashboard = $this->app->handle($this->request('GET', '/api/dashboard', [], $cookies, $csrf));
        self::assertSame(200, $dashboard->getStatusCode());
        $data = $this->json($dashboard);
        self::assertSame('real', $data['source']);
        self::assertEquals(0, $data['income']);
        self::assertEquals(0, $data['expenses']);
        self::assertEquals(0, $data['balance']);
        self::assertCount(0, $data['accounts']);
        self::assertCount(6, $data['evolution']);
        $other = $this->app->handle($this->request('GET', '/api/dashboard?period=2026-11', [], $cookies, $csrf));
        self::assertEquals(0, $this->json($other)['balance']);
        $invalid = $this->app->handle($this->request('GET', '/api/dashboard?period=invalid', [], $cookies, $csrf));
        self::assertSame(422, $invalid->getStatusCode());

        $logout = $this->app->handle($this->request('POST', '/api/auth/logout', [], $cookies, $csrf));
        self::assertSame(200, $logout->getStatusCode());
        self::assertStringContainsString('Max-Age=0', $logout->getHeaderLine('Set-Cookie'));
        $after = $this->app->handle($this->request('GET', '/api/dashboard', [], $cookies, $csrf));
        self::assertSame(401, $after->getStatusCode());
    }

    public function testRecoveryRoutesAndGenericResponse(): void
    {
        $session = $this->app->handle($this->request('GET', '/api/session'));
        preg_match('/family_session=([0-9a-f]{64})/', $session->getHeaderLine('Set-Cookie'), $matches);
        $csrf = $this->json($session)['csrfToken'];
        $cookies = [FrontendAuthorization::SESSION_COOKIE => $matches[1]];
        $this->app->handle($this->request('POST', '/api/auth/register', [
            'name' => 'Maria', 'email' => 'maria@example.com', 'password' => 'senha-segura', 'confirmPassword' => 'senha-segura', 'acceptTerms' => true,
        ], $cookies, $csrf));

        $forgot = $this->app->handle($this->request('POST', '/api/auth/forgot-password', ['email' => 'maria@example.com'], $cookies, $csrf));
        $unknown = $this->app->handle($this->request('POST', '/api/auth/forgot-password', ['email' => 'unknown@example.com'], $cookies, $csrf));
        self::assertSame($this->json($forgot), $this->json($unknown));
        $token = explode('#token=', $this->mail->sent[0]['link'])[1];
        $valid = $this->app->handle($this->request('POST', '/api/auth/reset/validate', ['token' => $token], $cookies, $csrf));
        self::assertTrue($this->json($valid)['valid']);
        $reset = $this->app->handle($this->request('POST', '/api/auth/reset', ['token' => $token, 'password' => 'nova-senha', 'confirmPassword' => 'nova-senha'], $cookies, $csrf));
        self::assertSame(200, $reset->getStatusCode());
        $invalid = $this->app->handle($this->request('POST', '/api/auth/reset/validate', ['token' => $token], $cookies, $csrf));
        self::assertFalse($this->json($invalid)['valid']);
    }

    public function testTransactionsRequireAuthAndSupportCrud(): void
    {
        $session = $this->app->handle($this->request('GET', '/api/session'));
        preg_match('/family_session=([0-9a-f]{64})/', $session->getHeaderLine('Set-Cookie'), $matches);
        $csrf = $this->json($session)['csrfToken'];
        $cookies = [FrontendAuthorization::SESSION_COOKIE => $matches[1]];
        self::assertSame(401, $this->app->handle($this->request('GET', '/api/transactions', [], $cookies, $csrf))->getStatusCode());
        $this->app->handle($this->request('POST', '/api/auth/register', [
            'name' => 'Maria', 'email' => 'maria@example.com', 'password' => 'senha-segura', 'confirmPassword' => 'senha-segura', 'acceptTerms' => true,
        ], $cookies, $csrf));
        $login = $this->app->handle($this->request('POST', '/api/auth/login', ['email' => 'maria@example.com', 'password' => 'senha-segura'], $cookies, $csrf));
        preg_match('/family_auth=([0-9a-f]{64})/', $login->getHeaderLine('Set-Cookie'), $authCookie);
        $cookies[FrontendAuthorization::AUTH_COOKIE] = $authCookie[1];
        $data = ['kind' => 'expense', 'amountCents' => 12000, 'description' => 'Mercado', 'category' => 'food', 'date' => '2026-12-29', 'account' => null];
        $create = $this->app->handle($this->request('POST', '/api/transactions', $data, $cookies, $csrf));
        self::assertSame(201, $create->getStatusCode());
        $id = $this->json($create)['id'];
        $update = $this->app->handle($this->request('PUT', '/api/transactions/' . $id, array_merge($data, ['amountCents' => 15000]), $cookies, $csrf));
        self::assertSame(15000, $this->json($update)['amountCents']);
        $delete = $this->app->handle($this->request('DELETE', '/api/transactions/' . $id, [], $cookies, $csrf));
        self::assertSame(200, $delete->getStatusCode());
        $restore = $this->app->handle($this->request('POST', '/api/transactions/' . $id . '/restore', [], $cookies, $csrf));
        self::assertSame(15000, $this->json($restore)['amountCents']);
    }

    public function testOptionsAreCreatedAndReturnedForTheAuthenticatedUser(): void
    {
        $session = $this->app->handle($this->request('GET', '/api/session'));
        preg_match('/family_session=([0-9a-f]{64})/', $session->getHeaderLine('Set-Cookie'), $matches);
        $csrf = $this->json($session)['csrfToken'];
        $cookies = [FrontendAuthorization::SESSION_COOKIE => $matches[1]];
        self::assertSame(401, $this->app->handle($this->request('POST', '/api/transaction-options/category', ['label' => 'Pets'], $cookies, $csrf))->getStatusCode());
        $this->app->handle($this->request('POST', '/api/auth/register', [
            'name' => 'Maria', 'email' => 'maria@example.com', 'password' => 'senha-segura', 'confirmPassword' => 'senha-segura', 'acceptTerms' => true,
        ], $cookies, $csrf));
        $login = $this->app->handle($this->request('POST', '/api/auth/login', ['email' => 'maria@example.com', 'password' => 'senha-segura'], $cookies, $csrf));
        preg_match('/family_auth=([0-9a-f]{64})/', $login->getHeaderLine('Set-Cookie'), $authCookie);
        $cookies[FrontendAuthorization::AUTH_COOKIE] = $authCookie[1];
        $category = $this->app->handle($this->request('POST', '/api/transaction-options/category', ['label' => 'Pets'], $cookies, $csrf));
        self::assertSame(200, $category->getStatusCode());
        $account = $this->app->handle($this->request('POST', '/api/transaction-options/account', ['label' => 'Aluguel'], $cookies, $csrf));
        self::assertSame('Aluguel', $this->json($account)['label']);
        $list = $this->json($this->app->handle($this->request('GET', '/api/transactions', [], $cookies, $csrf)));
        self::assertContains($this->json($category), $list['categories']);
        self::assertContains($this->json($account), $list['accounts']);
    }

    public function testAccountsCanBeManaged(): void
    {
        $session = $this->app->handle($this->request('GET', '/api/session'));
        preg_match('/family_session=([0-9a-f]{64})/', $session->getHeaderLine('Set-Cookie'), $matches);
        $csrf = $this->json($session)['csrfToken'];
        $cookies = [FrontendAuthorization::SESSION_COOKIE => $matches[1]];
        $this->app->handle($this->request('POST', '/api/auth/register', [
            'name' => 'Maria', 'email' => 'maria@example.com', 'password' => 'senha-segura', 'confirmPassword' => 'senha-segura', 'acceptTerms' => true,
        ], $cookies, $csrf));
        $login = $this->app->handle($this->request('POST', '/api/auth/login', ['email' => 'maria@example.com', 'password' => 'senha-segura'], $cookies, $csrf));
        preg_match('/family_auth=([0-9a-f]{64})/', $login->getHeaderLine('Set-Cookie'), $authCookie);
        $cookies[FrontendAuthorization::AUTH_COOKIE] = $authCookie[1];
        $data = ['label' => 'Aluguel', 'amountCents' => 90000, 'dueDate' => '2026-12-05', 'category' => 'housing', 'paid' => true];
        $created = $this->app->handle($this->request('POST', '/api/accounts', $data, $cookies, $csrf));
        self::assertSame(201, $created->getStatusCode());
        $id = $this->json($created)['id'];
        $updated = $this->app->handle($this->request('PUT', '/api/accounts/' . $id, array_merge($data, ['label' => 'Aluguel novo']), $cookies, $csrf));
        self::assertSame('Aluguel novo', $this->json($updated)['label']);
        self::assertCount(1, $this->json($this->app->handle($this->request('GET', '/api/accounts', [], $cookies, $csrf)))['accounts']);
        $payment = $this->app->handle($this->request('PUT', '/api/accounts/' . $id . '/payments/2026-12', ['amountCents' => 95000, 'paidAt' => '2026-12-15'], $cookies, $csrf));
        self::assertSame(200, $payment->getStatusCode());
        self::assertSame(95000, $this->json($payment)['payments']['2026-12']['amountCents']);
        self::assertSame(90000, $this->json($payment)['amountCents']);
        $undo = $this->app->handle($this->request('DELETE', '/api/accounts/' . $id . '/payments/2026-12', [], $cookies, $csrf));
        self::assertSame(200, $undo->getStatusCode());
        self::assertArrayNotHasKey('2026-12', $this->json($undo)['payments']);
        self::assertSame(200, $this->app->handle($this->request('DELETE', '/api/accounts/' . $id, [], $cookies, $csrf))->getStatusCode());
    }

    private function request(string $method, string $path, array $data = [], array $cookies = [], ?string $token = null): ServerRequestInterface
    {
        $request = (new ServerRequestFactory())->createServerRequest($method, $path)
            ->withHeader('Origin', $this->config->appUrl)
            ->withHeader('X-Requested-With', 'XMLHttpRequest')
            ->withCookieParams($cookies);

        $query = parse_url($path, PHP_URL_QUERY);
        if (is_string($query)) {
            parse_str($query, $params);
            $request = $request->withQueryParams($params);
        }

        if ($token !== null) $request = $request->withHeader(FrontendAuthorization::CSRF_HEADER, $token);
        if (in_array($method, ['POST', 'PUT'], true)) $request = $request->withParsedBody($data);

        return $request;
    }

    private function json(ResponseInterface $response): array
    {
        return json_decode((string) $response->getBody(), true, flags: JSON_THROW_ON_ERROR);
    }
}
