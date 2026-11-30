# Revisão de manutenção — novembro de 2026

Branch `manutencao/2026-11`, a partir do commit `41fa23b`. Todas as fases do
plano foram feitas, mas **nada foi publicado** (nem Firebase nem Vercel).

## O que mudou, por fase

| Fase | Commit | Resultado verificado |
|---|---|---|
| 0 | `9f610d6` | backup (`npm run backup`) e CI |
| 1 | `3d839ef` | falha de leitura não apaga a nuvem; edição offline sobrevive (testado no emulador) |
| 2 | `fcf881c` | regras com testes no emulador; o pior caso cabe no orçamento de 1000 expressões |
| 3 | `5ecd3e5` | login anônimo e dados em `usuarios/{uid}`; dois usuários veem catálogos separados |
| 4 | `b4c2bd1` | editar um campo = 1 escrita, 0 leituras |
| 5 | `89c5413` | sem rolagem lateral de 280 a 768 px; axe sem violações; abre sem internet (PWA) |
| 6 | `15f442b` … `8cbed70` | JS inicial de 899 kB para 298 kB (gzip de 272 para 91 kB); ESLint e Prettier no CI; código dividido; 103 testes |
| 7 | `0036446` | `docs/manutencao.md` e data de conferência das taxas na tela |

## Achados que a revisão original não tinha

1. **Nenhuma simulação era gravada na nuvem**, nem a padrão: as regras
   estouravam o limite de 1000 expressões. Produtos com mais de ~13 linhas
   também eram negados. Corrigido na Fase 2.
2. **Letras pequenas no celular (feedback do Fold):** a coluna do formulário
   crescia até 544 px num celular de 375 px, e o navegador afastava o zoom
   da página inteira. Corrigido na Fase 5.
3. **Sessão anônima inválida travava o app** no aviso de erro (por exemplo,
   usuário apagado no console). Agora entra com um usuário novo, mas só nesse
   caso; erro de rede nunca troca de usuário.

## O que falta, e só você pode fazer

Na ordem de `docs/migracao.md`:

1. `npm run backup`.
2. Confirmar se o projeto `ak-reis-prime` atende outros apps (o deploy das
   regras substitui as regras do projeto inteiro).
3. Console do Firebase → Authentication → Método de login → ativar
   **Anônimo**.
4. `firebase deploy --only firestore:rules` (etapa A, que é o
   `firestore.rules` atual).
5. Merge da branch e deploy na Vercel.
6. Depois que os clientes abrirem o app: etapa B das regras e, 30 dias
   depois, remover o caminho antigo.

## O que não foi verificado

- **Lighthouse:** não rodou nesta máquina (o Chrome perde a página durante a
  análise, provavelmente pelo iframe do login do Firebase). Rode no DevTools
  do Chrome e anote a nota em `docs/manutencao.md`.
- **Aparelho real:** nenhum teste num celular ou no Fold; só emulação de
  tamanho de tela.
- **Produção:** tudo foi testado nos emuladores locais (`npm run dev:emulador`),
  nunca contra o Firebase real.
- **4 avisos do ESLint** (`react-hooks/exhaustive-deps`) ficaram como aviso:
  corrigi-los muda quando o cálculo roda e pede teste na interface.
