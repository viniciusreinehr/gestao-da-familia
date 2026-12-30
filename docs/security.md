# Segurança e LGPD

## Segredo e criptografia

- `APP_SECRET` é exclusivo do back-end, deve ter 64 caracteres hexadecimais (32 bytes), ser gerado aleatoriamente e nunca ser versionado ou enviado ao navegador. Não use `VITE_` para ele.
- A classe `FamilyFinance\Security\Crypto` usa AES-256-GCM via OpenSSL, nonce aleatório de 12 bytes e tag autenticada de 16 bytes. O formato binário contém versão, nonce, tag e ciphertext. O contexto (`record:person`, por exemplo) é autenticado e deve ser sempre o mesmo ao salvar e ler.
- Dados identificáveis ou sensíveis não podem ser salvos em texto puro: nomes, CPF, dados de contato e demais campos sujeitos à LGPD devem ser criptografados antes de chegar ao banco. Um campo como `record_type` deve conter somente uma categoria fixa, nunca nome ou identificador pessoal. A migration inicial oferece `sensitive_records.encrypted_payload` como `VARBINARY`.
- A chave não fica no banco. O acesso de leitura ao banco não revela os dados criptografados sem a chave. Faça backup seguro e separado da chave, restrinja acesso e não registre payloads nem dados sensíveis em logs. A perda da chave impede a recuperação.
- Use HTTPS em produção e não comite a chave. Em caso de vazamento, rotacione a chave e planeje uma migração controlada dos dados antes de remover a chave antiga; esta estrutura inicial ainda não implementa rotação de chaves.
- A tabela `users` guarda nome e e-mail criptografados com contextos separados, senha como hash e um índice HMAC do e-mail normalizado (não contém e-mail em texto puro). O índice usa `APP_SECRET` e não permite recuperar o endereço sem a chave.
- A tabela `transactions` guarda o lançamento inteiro em `encrypted_payload`, incluindo descrição, categoria, valor, data e conta opcional. O contexto inclui o ID do usuário; a API valida a propriedade de cada registro. A exclusão é lógica para permitir desfazer e os dados permanecem criptografados.
- Nas telas de login e cadastro, comunique gratuidade, criptografia dos dados financeiros e acesso individual aos próprios dados. Evite garantir segurança absoluta ou afirmar que os dados são inacessíveis a qualquer pessoa.
- A autenticação usa cookie `family_auth` separado, `HttpOnly`, `SameSite=Strict` e `Secure` em HTTPS. Apenas o hash do token de sessão é guardado no banco; sessões expiram em 7 dias e são revogadas ao redefinir a senha.
- Links de recuperação são aleatórios, de uso único, expiram em 30 minutos e são guardados somente como hash. O e-mail envia o token no fragmento (`#token=`), que não é enviado ao servidor da página nem ao referer. A API recebe o token no corpo do POST, nunca na URL.
- Recuperação retorna a mesma mensagem para e-mails existentes ou não, e o SMTP é verificado antes de consultar a conta. O cadastro também retorna a mesma mensagem para e-mails já cadastrados. A UI não expõe dados sensíveis em logs.

## Autorização da API

- O middleware exige `X-Requested-With: XMLHttpRequest`, origem/referer permitido e `Sec-Fetch-Site` de mesma origem quando enviado. O servidor não habilita CORS.
- `GET /api/session` emite um cookie `HttpOnly`, `SameSite=Strict` e, em HTTPS, `Secure`, e entrega um token CSRF separado, derivado pelo back com HMAC. A rota só estabelece a sessão; não retorna dados financeiros.
- As demais rotas `/api/*` exigem esse cookie e o token no cabeçalho `X-CSRF-Token`. O front guarda o token em memória, não em `localStorage`; o segredo de criptografia nunca sai do back.
- Esses controles protegem a fronteira navegador/front e a origem da aplicação, mas não tornam a API impossível de reproduzir por outro cliente: cabeçalhos e cookies podem ser forjados por um programa que tenha acesso à rede. O dashboard agora também exige sessão autenticada; recursos financeiros futuros exigem autorização por família/recurso e limites de acesso.
- Em desenvolvimento, `APP_DEV_ORIGIN` permite explicitamente a origem do Vite, apenas com `APP_ENV=development`. Em produção, somente `APP_URL` é aceita.
- Antes de publicar em produção, configure SMTP autenticado/TLS e um remetente autorizado; avalie também limitação de tentativas e limpeza periódica de tokens expirados. O Mailpit é apenas para desenvolvimento.
