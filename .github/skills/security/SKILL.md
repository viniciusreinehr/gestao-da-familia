---
name: security
description: Avaliar alterações que envolvem autorização, dados pessoais, configuração ou criptografia.
---

# Segurança e LGPD

1. Leia `docs/security.md` e preserve o segredo `APP_SECRET` exclusivamente no back-end.
2. Não armazene dados pessoais identificáveis em texto puro; use criptografia autenticada e contexto estável.
3. Não exponha dados sensíveis em logs, URLs, builds ou exemplos; não versione credenciais reais.
4. Mantenha a origem, o cookie `HttpOnly`/`SameSite` e o token CSRF da API. Não habilite CORS indiscriminadamente.
5. Não confunda autorização do front com autenticação de usuários; dados reais exigem autenticação e autorização por recurso.
