---
name: backend
description: Implementar ou revisar rotas, migrations e regras PHP deste projeto.
---

# Back-end PHP

1. Use PHP 8.5, tipagem estrita e o namespace `FamilyFinance\` em `src/`.
2. Mantenha as rotas da API sob `/api`; use o middleware de autorização e respostas JSON explícitas.
3. Preserve a compatibilidade com MySQL 5.7 e use migrations numeradas para o esquema.
4. Use `FamilyFinance\Security\Crypto` com contexto estável para dados pessoais; nunca registre nem salve o plaintext.
5. Instale dependências via Composer, mantenha `composer.lock` e valide com `composer test`.
