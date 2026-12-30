# Rumo da Casa

Aplicação de gestão financeira familiar: back-end PHP 8.5, front-end React/TypeScript compilado com Vite e estilos Tailwind CSS. O banco é MySQL 5.7 e as tabelas são criadas por migrations. O resumo usa os dados reais do usuário autenticado.

## Executar com Docker

1. Copie `.env.example` para `.env`.
2. Gere valores independentes para `APP_SECRET` e `DB_PASSWORD` e preencha o `.env`:

   ```sh
   php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
   php -r "echo bin2hex(random_bytes(20)), PHP_EOL;"
   ```

   Se não tiver PHP no host, use `openssl rand -hex 32` e `openssl rand -hex 20`.
3. Inicie os serviços:

   ```sh
   docker compose up --build
   ```

4. Em outro terminal, aplique as migrations e abra `http://localhost:8080/dashboard`:

   ```sh
   docker compose exec php composer migrate
   ```

O serviço `frontend` instala dependências e gera `public/index.html` e `public/assets/`; depois termina, como esperado. O PHP continua servindo os arquivos compilados. A API está em `/api`; autenticação e dashboard exigem o banco e as migrations. `docker compose down` encerra os serviços; `docker compose down -v` também apaga o banco local. Se a imagem PHP mudou após uma falha de instalação, execute `docker compose up --build` novamente para reconstruí-la; não é necessário apagar os volumes.

O nome interno do projeto Docker permanece `gestao-da-familia` para manter os volumes existentes após renomear a pasta. Não altere esse nome se quiser continuar usando o banco local atual.

Para testar o fluxo: abra `/cadastro`, crie uma conta e entre em `/login`. Para recuperação, use `/esqueci-minha-senha`; em desenvolvimento o Mailpit recebe os e-mails em `http://localhost:8025`. O link recebido abre `/recuperar-senha` e expira em 30 minutos. Em produção configure `MAILER_DSN` com SMTP real e `MAIL_FROM` com um remetente autorizado.

Em `/lancamentos`, registre entradas e saídas, edite ou exclua lançamentos e desfaça a última exclusão. Os valores são guardados em centavos e os detalhes são criptografados no banco. O resumo soma lançamentos efetivados e contas pagas, sem duplicar pagamentos vinculados.

O campo de mês e ano do resumo permite consultar qualquer período. Meses futuros mostram uma previsão com lançamentos datados e contas ainda não pagas; o mês atual separa valores efetivados e previstos.

Em `/contas`, cadastre e gerencie contas da casa com categoria, valor previsto, vencimento e repetição mensal opcional. Selecione o mês e use **Efetivar valor** para registrar o valor real de cada mês sem alterar a previsão; é possível corrigir ou desfazer o pagamento. A aba Categorias permite consultar e cadastrar categorias; as contas cadastradas também ficam disponíveis no lançamento.

Em `/extrato`, consulte lançamentos rápidos e contas efetivadas. A tela `/lancamentos` fica dedicada ao formulário; edição e exclusão dos lançamentos podem ser feitas no extrato.

### Conectar no DBeaver

O MySQL é publicado somente no endereço local do host. Após iniciar o Docker, use:

| Campo | Valor |
| --- | --- |
| Host | `127.0.0.1` |
| Porta | `3306` (ou `DB_PUBLISHED_PORT` se alterada no `.env`) |
| Banco | `family_finance` (ou `DB_NAME`) |
| Usuário | `family_app` (ou `DB_USER`) |
| Senha | O valor de `DB_PASSWORD` no `.env` |

Se o DBeaver estiver rodando no mesmo host do Docker, use `127.0.0.1`, não `db`: `db` é um nome interno da rede Docker. Para verificar a publicação, execute `docker compose port db 3306`. Se a porta 3306 já estiver ocupada no host, defina `DB_PUBLISHED_PORT=3307` no `.env` e use `3307` no DBeaver; a porta interna do contêiner continua `3306`.

## Desenvolvimento e testes

```sh
docker compose exec php composer test
docker compose run --rm frontend npm test
docker compose run --rm frontend npm run build
```

O front usa URLs amigáveis; `/` redireciona para `/dashboard`. Para editar o front em modo live, com a API já rodando, defina `APP_DEV_ORIGIN=http://localhost:5173` no `.env`, reinicie o PHP e execute `docker compose run --rm --service-ports frontend npm run dev`. Acesse `http://localhost:5173/dashboard`.

Veja [documentação](docs/README.md), [regras de desenvolvimento](docs/development.md), [segurança e LGPD](docs/security.md) e [skills do projeto](skills/README.md).
