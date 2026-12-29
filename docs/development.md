# Desenvolvimento

## Regras iniciais

- PHP 8.5, tipagem estrita, namespaces PSR-4 `FamilyFinance\` e dependências via Composer. Mantenha regras de domínio em `src/`, nunca em `public/`.
- React com TypeScript estrito, componentes funcionais, React Router para navegação e Tailwind para estilos. Dependências e scripts via `package.json`.
- Mantenha os contratos da API explícitos; a UI deve tratar carregamento, erro e recuperação. Não coloque segredos ou dados sensíveis no front.
- Toda alteração de esquema deve ter migration SQL numerada; não edite uma migration já aplicada em ambientes compartilhados. Crie outra para corrigir.
- Não versione `.env`, dependências, builds ou dados de banco. Mantenha `composer.lock` e `package-lock.json`.
- Acrescente testes próximos ao comportamento alterado. Não trate erros como sucesso ou silencie falhas.
- A documentação e as skills devem evoluir junto com as decisões; mantenha os exemplos livres de segredos reais.

## Comandos locais sem Docker

Requer PHP 8.5 (extensões `openssl`, `pdo_mysql`), Composer, Node 22.12+ e MySQL 5.7 para migrations:

```sh
composer install
npm ci
npm run build
composer test
npm test
php -S localhost:8080 -t public public/router.php
```

Copie `.env.example` para `.env` e defina `APP_SECRET`, `DB_PASSWORD` e os dados de acesso ao banco local. Se o MySQL estiver no host, use `DB_HOST=127.0.0.1`. Para desenvolvimento com Vite, use `APP_DEV_ORIGIN=http://localhost:5173`, `npm run dev` e acesse a porta 5173; o proxy encaminha `/api` para a porta 8080. O build é necessário para a execução pela hospedagem PHP.

Para testar recuperação local, inicie o Mailpit com `docker compose up -d mailpit` e configure `MAILER_DSN=smtp://127.0.0.1:1025` caso o PHP rode no host (no Docker use `smtp://mailpit:1025`). Abra `http://localhost:8025` para ver os e-mails; o Mailpit é somente para desenvolvimento.

No Linux/WSL, se seu usuário não for UID/GID `1000`, configure `LOCAL_UID` e `LOCAL_GID` no `.env` com `id -u` e `id -g`. O contêiner do front usa esses valores para manter os arquivos gerados em `public/` editáveis no host.

## Publicação PHP

1. Instale as dependências com `composer install --no-dev --prefer-dist --no-interaction`.
2. Execute `npm ci && npm run build`.
3. Publique `src/`, `migrations/`, `bin/`, `vendor/` e `public/` (incluindo o build); configure o document root no diretório `public/` e habilite `mod_rewrite`/`AllowOverride All` ou equivalente no servidor.
4. Configure `APP_ENV=production`, `APP_URL=https://seu-dominio.example` e `APP_SECRET` nas variáveis de ambiente do servidor, fora do document root; use `DB_*` adequados e configure `MAILER_DSN` com SMTP real e `MAIL_FROM`.
5. Rode `composer migrate` no ambiente publicado com as variáveis disponíveis; não exponha `vendor/`, `.env`, `src/` nem `migrations/`.

Para Apache, `public/.htaccess` já fornece o fallback. Para Nginx ou outro servidor, direcione arquivos existentes diretamente e todos os demais caminhos para `public/index.php`, sem expor o restante do repositório.
