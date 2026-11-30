# Migração: não há mais

A versão de novembro de 2026 chegou a ter login anônimo e dados por usuário.
Foi removido: o Precificar é de uso pessoal e volta a usar um único catálogo
em `precificacao/catalogo`, que é o mesmo que o app já usava.

Por isso não há ordem de publicação de regras nem importação. Basta publicar
as regras (`firestore.rules`) e o app novo. Os dados existentes continuam
no mesmo lugar.

Antes de publicar: `npm run backup`.
