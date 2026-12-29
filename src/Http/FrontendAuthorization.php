<?php

declare(strict_types=1);

namespace FamilyFinance\Http;

use FamilyFinance\Config;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\MiddlewareInterface;
use Psr\Http\Server\RequestHandlerInterface;
use Slim\Psr7\Factory\ResponseFactory;

final readonly class FrontendAuthorization implements MiddlewareInterface
{
    public const string SESSION_COOKIE = 'family_session';
    public const string CSRF_HEADER = 'X-CSRF-Token';
    public const string AUTH_COOKIE = 'family_auth';

    public function __construct(private Config $config)
    {
    }

    public function process(ServerRequestInterface $request, RequestHandlerInterface $handler): ResponseInterface
    {
        $origins = [$this->config->appUrl];

        if ($this->config->devOrigin !== null) {
            $origins[] = $this->config->devOrigin;
        }

        $origin = $request->getHeaderLine('Origin');
        $referer = $request->getHeaderLine('Referer');
        $fetchSite = $request->getHeaderLine('Sec-Fetch-Site');
        $isFrontend = $request->getHeaderLine('X-Requested-With') === 'XMLHttpRequest'
            && ($origin !== '' || $referer !== '' || $fetchSite !== '')
            && ($origin === '' || in_array(Config::normalizeOrigin($origin), $origins, true))
            && ($referer === '' || in_array(Config::originFromUrl($referer), $origins, true))
            && ($fetchSite === '' || $fetchSite === 'same-origin');

        if (!$isFrontend) {
            return $this->forbidden('A origem não está autorizada.');
        }

        if ($request->getMethod() === 'GET' && $request->getUri()->getPath() === '/api/session') {
            return $handler->handle($request);
        }

        $session = $this->session($request);
        $token = $request->getHeaderLine(self::CSRF_HEADER);

        if ($session === null || $token === '' || !hash_equals($this->token($session), $token)) {
            return $this->forbidden('A sessão do front não está autorizada.');
        }

        return $handler->handle($request);
    }

    public function session(ServerRequestInterface $request): ?string
    {
        $cookie = $request->getCookieParams()[self::SESSION_COOKIE] ?? null;

        return is_string($cookie) && preg_match('/\A[0-9a-f]{64}\z/', $cookie) === 1 ? $cookie : null;
    }

    public function token(string $session): string
    {
        return hash_hmac('sha256', 'frontend-session:' . $session, hex2bin($this->config->appSecret));
    }

    public function sessionCookie(string $session): string
    {
        return self::SESSION_COOKIE . '=' . $session
            . '; Path=/api; HttpOnly; SameSite=Strict'
            . (str_starts_with($this->config->appUrl, 'https://') ? '; Secure' : '');
    }

    public function authCookie(string $token, int $seconds): string
    {
        return self::AUTH_COOKIE . '=' . $token
            . '; Path=/api; HttpOnly; SameSite=Strict; Max-Age=' . $seconds
            . (str_starts_with($this->config->appUrl, 'https://') ? '; Secure' : '');
    }

    public function authToken(ServerRequestInterface $request): ?string
    {
        $cookie = $request->getCookieParams()[self::AUTH_COOKIE] ?? null;

        return is_string($cookie) && preg_match('/\A[0-9a-f]{64}\z/', $cookie) === 1 ? $cookie : null;
    }

    private function forbidden(string $message): ResponseInterface
    {
        $response = (new ResponseFactory())->createResponse(403);
        $response->getBody()->write(json_encode(['error' => $message], JSON_THROW_ON_ERROR));

        return $response->withHeader('Content-Type', 'application/json');
    }
}
