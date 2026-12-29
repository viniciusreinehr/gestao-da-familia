<?php

declare(strict_types=1);

namespace FamilyFinance\Auth;

use FamilyFinance\Config;
use FamilyFinance\Http\ApiException;
use FamilyFinance\Security\Crypto;

final readonly class AuthService
{
    public const int SESSION_SECONDS = 604800;
    public const int RESET_SECONDS = 1800;

    public function __construct(
        private AuthRepository $repository,
        private Crypto $crypto,
        private Config $config,
        private MailDelivery $mail,
    ) {
    }

    public function register(array $data): string
    {
        $name = $this->text($data, 'name');
        $email = $this->email($data);
        $password = $this->password($data, 'password');
        $errors = [];

        if (preg_match('/\A[^\x00-\x1F\x7F]{1,100}\z/u', $name) !== 1) {
            $errors['name'] = 'Informe um nome de até 100 caracteres.';
        }

        if (($data['confirmPassword'] ?? null) !== $password) {
            $errors['confirmPassword'] = 'As senhas não coincidem.';
        }

        if (($data['acceptTerms'] ?? null) !== true) {
            $errors['acceptTerms'] = 'Aceite os termos e a política de privacidade para continuar.';
        }

        $this->failIf($errors);
        $hash = password_hash($password, PASSWORD_DEFAULT);

        if ($this->repository->findByEmail($this->lookup($email)) === null) {
            try {
                $this->repository->createUser(
                    $this->lookup($email),
                    $this->crypto->encrypt($email, 'auth:user:email'),
                    $this->crypto->encrypt($name, 'auth:user:name'),
                    $hash,
                );
            } catch (DuplicateEmail) {
                // O cadastro retorna a mesma mensagem para não revelar contas existentes.
            }
        }

        return 'Se este e-mail ainda não estiver cadastrado, sua conta foi criada. Você já pode entrar ou recuperar sua senha.';
    }

    public function login(array $data): string
    {
        $email = $this->email($data);
        $password = $this->text($data, 'password');
        $this->failIf($password === '' ? ['password' => 'Informe sua senha.'] : []);
        if (strlen($password) > 72 || str_contains($password, "\0")) {
            throw new ApiException(401, 'E-mail ou senha incorretos.');
        }
        $user = $this->repository->findByEmail($this->lookup($email));

        if ($user === null) {
            password_verify($password, '$2y$12$WOvzHRfuHvvgAj/v6u5fg.CNf2TcHYK9bKroq4EgjxoXskC.4k2U6');
            throw new ApiException(401, 'E-mail ou senha incorretos.');
        }

        if (!password_verify($password, $user['password_hash'])) {
            throw new ApiException(401, 'E-mail ou senha incorretos.');
        }

        $token = bin2hex(random_bytes(32));
        $this->repository->createSession((int) $user['id'], $this->tokenHash($token), $this->expiry(self::SESSION_SECONDS));

        return $token;
    }

    public function current(?string $token): ?array
    {
        if (!$this->validToken($token)) {
            return null;
        }

        $user = $this->repository->sessionUser($this->tokenHash($token));

        return $user === null ? null : $this->userData($user);
    }

    public function logout(?string $token): void
    {
        if ($this->validToken($token)) {
            $this->repository->deleteSession($this->tokenHash($token));
        }
    }

    public function forgot(array $data): string
    {
        $email = $this->email($data);

        if (!$this->mail->isConfigured()) {
            throw new ApiException(503, 'O envio de e-mail não está configurado. Tente novamente mais tarde.');
        }

        $this->mail->check();
        $user = $this->repository->findByEmail($this->lookup($email));

        if ($user !== null) {
            $token = bin2hex(random_bytes(32));
            $this->repository->replaceReset((int) $user['id'], $this->tokenHash($token), $this->expiry(self::RESET_SECONDS));
            $recipient = $this->crypto->decrypt($user['email_encrypted'], 'auth:user:email');
            $this->mail->sendReset($recipient, $this->config->appUrl . '/recuperar-senha#token=' . $token);
        }

        return 'Se houver uma conta com este e-mail, enviaremos as instruções para redefinir a senha.';
    }

    public function validReset(?string $token): bool
    {
        return $this->validToken($token) && $this->repository->resetExists($this->tokenHash($token));
    }

    public function reset(array $data): string
    {
        $token = $this->text($data, 'token');
        $password = $this->password($data, 'password');
        $errors = [];

        if (($data['confirmPassword'] ?? null) !== $password) {
            $errors['confirmPassword'] = 'As senhas não coincidem.';
        }

        $this->failIf($errors);

        if (!$this->validReset($token)) {
            throw new ApiException(400, 'Este link expirou ou não é válido. Solicite uma nova recuperação.');
        }

        if (!$this->repository->consumeReset($this->tokenHash($token), password_hash($password, PASSWORD_DEFAULT))) {
            throw new ApiException(400, 'Este link expirou ou não é válido. Solicite uma nova recuperação.');
        }

        return 'Senha alterada com sucesso. Entre com sua nova senha.';
    }

    private function userData(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'name' => $this->crypto->decrypt($user['name_encrypted'], 'auth:user:name'),
        ];
    }

    private function lookup(string $email): string
    {
        return hash_hmac('sha256', 'auth:email:' . $email, hex2bin($this->config->appSecret), true);
    }

    private function tokenHash(string $token): string
    {
        return hash('sha256', $token, true);
    }

    private function validToken(?string $token): bool
    {
        return is_string($token) && preg_match('/\A[0-9a-f]{64}\z/', $token) === 1;
    }

    private function expiry(int $seconds): string
    {
        return gmdate('Y-m-d H:i:s', time() + $seconds);
    }

    private function text(array $data, string $key): string
    {
        $value = $data[$key] ?? null;

        if (!is_string($value)) {
            return '';
        }

        return $key === 'password' || $key === 'confirmPassword' ? $value : trim($value);
    }

    private function email(array $data): string
    {
        $email = strtolower($this->text($data, 'email'));

        if (strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $this->failIf(['email' => 'Informe um e-mail válido.']);
        }

        return $email;
    }

    private function password(array $data, string $key): string
    {
        $password = $this->text($data, $key);

        if (strlen($password) > 72 || str_contains($password, "\0") || preg_match('/\A.{8,}\z/us', $password) !== 1) {
            $this->failIf([$key => 'Use pelo menos 8 caracteres e no máximo 72 bytes.']);
        }

        return $password;
    }

    private function failIf(array $errors): void
    {
        if ($errors !== []) {
            throw new ApiException(422, 'Confira os dados informados.', $errors);
        }
    }
}
