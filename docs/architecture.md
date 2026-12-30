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

O React Router usa `BrowserRouter`: `/` redireciona para `/dashboard`, que exige autenticação. As telas públicas são `/login`, `/cadastro`, `/esqueci-minha-senha` e `/recuperar-senha`. O PHP entrega `public/index.html` para rotas de páginas e mantém as rotas `/api/*` separadas. O front solicita `GET /api/session`, recebe um token CSRF e usa as rotas `/api/auth/*`. O dashboard chama `GET /api/dashboard` com o token CSRF e sessão autenticada. O retorno contém `balance`, `income`, `expenses`, `currency`, `period`, `source: "real"`, `accounts` e `evolution`, calculados a partir dos lançamentos e contas pagas do usuário.

O resumo permite consultar qualquer mês e ano. Em meses futuros, os totais incluem lançamentos com data futura e contas não pagas com vencimento naquele mês; os campos `planned*` e `effective*` separam previsão e efetivação. No mês atual, os cards principais mostram valores efetivados e a previsão aparece separadamente. O card “Sobra do mês” usa fundo e textos vermelhos quando o saldo é negativo; para saldos zero ou positivos mantém o destaque verde.

`/lancamentos` permite criar, listar, editar e excluir lançamentos do usuário autenticado, além de desfazer a última exclusão. A API usa `GET/POST /api/transactions`, `PUT/DELETE /api/transactions/{id}` e `POST /api/transactions/{id}/restore`. Valores são enviados em centavos inteiros; descrição, categoria, data, valor e conta opcional são criptografados juntos no banco. O resumo agrega lançamentos reais e contas pagas; pagamentos rápidos vinculados à mesma conta e mês são descontados do valor da conta para evitar duplicação.

Categorias e contas também podem ser cadastradas em modais no lançamento. As opções personalizadas são privadas por usuário, têm nomes criptografados e ficam disponíveis em futuras visitas. A API de cadastro usa `POST /api/transaction-options/category` ou `POST /api/transaction-options/account`; a listagem de lançamentos retorna as opções disponíveis.

`/contas` gerencia contas da casa com nome, categoria, valor previsto, vencimento e repetição mensal opcional. O mês de efetivação permite informar, corrigir e desfazer o valor real de cada mês sem alterar a previsão; valores e datas de pagamento ficam criptografados no histórico da conta. A API usa `GET/POST /api/accounts`, `PUT/DELETE /api/accounts/{id}` e `PUT/DELETE /api/accounts/{id}/payments/{period}`. A tela também lista e permite cadastrar categorias.

Os campos de valor de lançamentos, previsão de contas e efetivação usam a mesma máscara brasileira: dígitos são inseridos como centavos e valores colados podem incluir `R$`, separador de milhar e vírgula decimal. A API continua recebendo centavos inteiros.

`/extrato` reúne os lançamentos rápidos e as contas marcadas como pagas, com filtros por origem e tipo. A edição de um lançamento rápido abre `/lancamentos?editar={id}`; exclusão e desfazer ficam no extrato. Contas efetivadas usam a data de pagamento, quando informada, ou o vencimento como referência para registros antigos.

O Vite gera `public/index.html` e `public/assets/`, que não são versionados. Ele não limpa `public/`, pois `index.php` e `.htaccess` precisam permanecer. O Apache reescreve apenas caminhos inexistentes para `index.php`; arquivos estáticos existentes são servidos diretamente. O HTML não é armazenado em cache (`no-store`) para que novos builds sejam descobertos ao recarregar; os arquivos de `assets/` têm nomes com hash.

No mobile, a aplicação usa a altura da janela e o menu principal ocupa uma linha própria na parte inferior, fora da área rolável e com espaço para a área segura do dispositivo. O formulário de lançamento usa campos de largura limitada, inclusive para opções longas. As listas de contas e do extrato permitem quebrar nomes longos sem ampliar a página horizontalmente; a tabela de evolução permanece disponível para leitores de tela sem ocupar espaço visual.

O executor de migrations registra os arquivos aplicados em `schema_migrations`. A migration inicial cria uma tabela genérica `sensitive_records` para demonstrar o armazenamento binário criptografado; a migration de autenticação cria `users`, `auth_sessions` e `password_resets`. Ainda não há fluxo de gravação de lançamentos financeiros reais. MySQL 5.7 foi escolhido por ser a versão 5 disponível no Docker e deve ser confirmado com a hospedagem antes de publicar; é uma versão fora de suporte e deverá ser atualizada quando possível. A imagem usa `linux/amd64` por compatibilidade com o MySQL 5.7 oficial.
