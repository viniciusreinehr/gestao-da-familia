<?php

declare(strict_types=1);

namespace FamilyFinance\Tests\Http;

use FamilyFinance\Config;
use FamilyFinance\Http\Application;
use FamilyFinance\Http\FrontendAuthorization;
use PHPUnit\Framework\TestCase;
use Slim\App;
use Slim\Psr7\Factory\ServerRequestFactory;

final class ApplicationTest extends TestCase
{
    private App $app;
    private Config $config;

    protected function setUp(): void
    {
        $this->config = new Config('http://localhost:8080', str_repeat('a', 64), 'testing');
        $this->app = Application::create($this->config);
    }

    public function testDashboardRequiresAnAuthorizedFrontendSession(): void
    {
        $request = $this->request('/api/dashboard');
        $response = $this->app->handle($request);
        self::assertSame(403, $response->getStatusCode());
        self::assertSame('no-store', $response->getHeaderLine('Cache-Control'));

        $session = $this->app->handle($this->request('/api/session'));
        self::assertSame(200, $session->getStatusCode());
        $cookie = $session->getHeaderLine('Set-Cookie');
        self::assertStringContainsString('HttpOnly; SameSite=Strict', $cookie);
        self::assertStringNotContainsString('Secure', $cookie);
        preg_match('/family_session=([0-9a-f]{64})/', $cookie, $matches);
        self::assertArrayHasKey(1, $matches);
        $token = json_decode((string) $session->getBody(), true, flags: JSON_THROW_ON_ERROR)['csrfToken'];

        $dashboard = $this->app->handle($this->request('/api/dashboard', [
            FrontendAuthorization::CSRF_HEADER => $token,
        ])->withCookieParams([FrontendAuthorization::SESSION_COOKIE => $matches[1]]));
        self::assertSame(401, $dashboard->getStatusCode());
        self::assertSame('application/json', $dashboard->getHeaderLine('Content-Type'));
        self::assertSame('Entre na sua conta para acessar o dashboard.', json_decode((string) $dashboard->getBody(), true, flags: JSON_THROW_ON_ERROR)['error']);
    }

    public function testRejectsWrongOriginHeaderTokenAndCookie(): void
    {
        $session = $this->app->handle($this->request('/api/session'));
        $token = json_decode((string) $session->getBody(), true, flags: JSON_THROW_ON_ERROR)['csrfToken'];
        $cookie = $session->getHeaderLine('Set-Cookie');
        preg_match('/family_session=([0-9a-f]{64})/', $cookie, $matches);
        $cookies = [FrontendAuthorization::SESSION_COOKIE => $matches[1]];

        $wrongOrigin = $this->request('/api/dashboard', [
            'Origin' => 'https://other.example',
            FrontendAuthorization::CSRF_HEADER => $token,
        ])->withCookieParams($cookies);
        $wrongReferer = $this->request('/api/dashboard', ['Referer' => 'https://other.example/dashboard']);
        $wrongSite = $this->request('/api/session', ['Sec-Fetch-Site' => 'cross-site']);
        $wrongToken = $this->request('/api/dashboard', [FrontendAuthorization::CSRF_HEADER => 'invalid'])->withCookieParams($cookies);
        $wrongCookie = $this->request('/api/dashboard', [FrontendAuthorization::CSRF_HEADER => $token])->withCookieParams([FrontendAuthorization::SESSION_COOKIE => str_repeat('b', 64)]);

        foreach ([$wrongOrigin, $wrongReferer, $wrongSite, $wrongToken, $wrongCookie] as $request) {
            self::assertSame(403, $this->app->handle($request)->getStatusCode());
        }

        $withoutHeader = (new ServerRequestFactory())->createServerRequest('GET', '/api/session');
        self::assertSame(403, $this->app->handle($withoutHeader)->getStatusCode());
        $withoutOrigin = $withoutHeader->withHeader('X-Requested-With', 'XMLHttpRequest');
        self::assertSame(403, $this->app->handle($withoutOrigin)->getStatusCode());
    }

    public function testSessionIsStableAndUnknownApiIsJson(): void
    {
        $session = str_repeat('c', 64);
        $first = $this->app->handle($this->request('/api/session')->withCookieParams([FrontendAuthorization::SESSION_COOKIE => $session]));
        $second = $this->app->handle($this->request('/api/session')->withCookieParams([FrontendAuthorization::SESSION_COOKIE => $session]));
        self::assertSame((string) $first->getBody(), (string) $second->getBody());
        self::assertSame('', $first->getHeaderLine('Set-Cookie'));

        $missing = $this->app->handle($this->request('/api/missing', [FrontendAuthorization::CSRF_HEADER => (new FrontendAuthorization($this->config))->token($session)])->withCookieParams([FrontendAuthorization::SESSION_COOKIE => $session]));
        self::assertSame(404, $missing->getStatusCode());
        self::assertSame('application/json', $missing->getHeaderLine('Content-Type'));
    }

    public function testHttpsCookieAndDevelopmentOrigin(): void
    {
        $config = new Config('https://family.example', str_repeat('a', 64), 'development', 'http://localhost:5173');
        $app = Application::create($config);
        $response = $app->handle($this->request('/api/session', ['Origin' => 'http://localhost:5173']));

        self::assertSame(200, $response->getStatusCode());
        self::assertStringContainsString('Secure', $response->getHeaderLine('Set-Cookie'));
    }

    public function testFrontendFallbackAndAssets(): void
    {
        $root = $this->app->handle($this->request('/dashboard'));
        self::assertContains($root->getStatusCode(), [200, 503]);
        self::assertSame('no-store', $root->getHeaderLine('Cache-Control'));
        self::assertSame('no-store', $this->app->handle($this->request('/index.html'))->getHeaderLine('Cache-Control'));
        self::assertSame(404, $this->app->handle($this->request('/assets/missing.js'))->getStatusCode());
    }

    private function request(string $path, array $headers = []): \Psr\Http\Message\ServerRequestInterface
    {
        $request = (new ServerRequestFactory())->createServerRequest('GET', $path);

        foreach (array_merge(['X-Requested-With' => 'XMLHttpRequest', 'Origin' => $this->config->appUrl], $headers) as $name => $value) {
            $request = $request->withHeader($name, $value);
        }

        return $request;
    }
}
