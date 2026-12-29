# Arquitetura

| Caminho | Responsabilidade |
| --- | --- |
| `src/` | PHP 8.5: configuração, middleware, rotas e segurança |
| `app/` | React + TypeScript: páginas, cliente da API, testes e estilos Tailwind |
| `public/` | Único diretório exposto pelo servidor; entrada PHP e saída compilada do Vite |
| `migrations/` | SQL versionado e idempotente para MySQL 5.7 |
| `bin/` | Comandos PHP, incluindo o executor de migrations |
| `tests/` | Testes PHP |
| `docs/` | Documentação funcional e técnica |
| `.github/skills/` | Skills de desenvolvimento descobertas pelo Copilot; índice em `skills/` |

O React Router usa `BrowserRouter`: `/` redireciona para `/dashboard`, que exige autenticação. As telas públicas são `/login`, `/cadastro`, `/esqueci-minha-senha` e `/recuperar-senha`. O PHP entrega `public/index.html` para rotas de páginas e mantém as rotas `/api/*` separadas. O front solicita `GET /api/session`, recebe um token CSRF e usa as rotas `/api/auth/*`. O dashboard chama `GET /api/dashboard` com o token CSRF e sessão autenticada. O retorno contém `balance`, `income`, `expenses`, `currency`, `period`, `source: "mock"`, `accounts` e `evolution`; não consulta dados financeiros. O menu também aponta para `/lancamentos`, `/contas` e `/evolucao`.

`/lancamentos` permite criar, listar, editar e excluir lançamentos do usuário autenticado, além de desfazer a última exclusão. A API usa `GET/POST /api/transactions`, `PUT/DELETE /api/transactions/{id}` e `POST /api/transactions/{id}/restore`. Valores são enviados em centavos inteiros; descrição, categoria, data, valor e conta opcional são criptografados juntos no banco. O resumo permanece demonstrativo e não agrega lançamentos reais. `/contas` e `/evolucao` continuam como páginas futuras; no formulário, a conta da casa pode ser informada manualmente sem integrar dados bancários.

O Vite gera `public/index.html` e `public/assets/`, que não são versionados. Ele não limpa `public/`, pois `index.php` e `.htaccess` precisam permanecer. O Apache reescreve apenas caminhos inexistentes para `index.php`; arquivos estáticos existentes são servidos diretamente.

O executor de migrations registra os arquivos aplicados em `schema_migrations`. A migration inicial cria uma tabela genérica `sensitive_records` para demonstrar o armazenamento binário criptografado; a migration de autenticação cria `users`, `auth_sessions` e `password_resets`. Ainda não há fluxo de gravação de lançamentos financeiros reais. MySQL 5.7 foi escolhido por ser a versão 5 disponível no Docker e deve ser confirmado com a hospedagem antes de publicar; é uma versão fora de suporte e deverá ser atualizada quando possível. A imagem usa `linux/amd64` por compatibilidade com o MySQL 5.7 oficial.
