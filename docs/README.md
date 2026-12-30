# Documentação

- [Arquitetura e estrutura](architecture.md)
- [Desenvolvimento e execução](development.md)
- [Segurança, autorização e LGPD](security.md)

As definições são iniciais e devem ser aprimoradas junto com as funcionalidades. O projeto possui cadastro, login, recuperação de senha, lançamentos, contas e resumo com dados reais por usuário. A tela dedicada de evolução ainda não foi implementada.

## Identidade visual

Os arquivos de marca ficam em `app/public/brand/` e são publicados em `/brand/` pelo Vite. O símbolo é desenhado em curvas Bézier e o nome usa os contornos da Plus Jakarta Sans 700, a fonte do sistema, sem depender da fonte instalada no navegador. O logotipo principal está disponível em SVG, PNG e WebP, nas composições empilhada e horizontal; há também símbolo isolado e versões branca e preta. A cor principal é `#1B6B5A`. O favicon está disponível em SVG, ICO, PNG e WebP, com ícones de 192 e 512 pixels e ícone Apple de 180 pixels. O ICO também é copiado para `/favicon.ico`.
