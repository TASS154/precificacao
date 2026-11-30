# Rotina de manutenção — Precificar

Comandos que aparecem aqui:

| Comando | O que faz | Precisa |
|---|---|---|
| `npm test` | testes do cálculo, dos limites, da sincronização e da interface | Node 22 |
| `npm run test:rules` | testes das regras do Firestore no emulador, incluindo o orçamento de expressões | Firebase CLI e Java 21 no PATH |
| `npm run lint` / `npm run format:check` | ESLint e Prettier (também rodam no CI) | — |
| `npm run build` | build de produção (gera o service worker do PWA) | — |
| `npm run dev:emulador` | app em `localhost:5174` ligado aos emuladores locais (não toca na nuvem real) | Firebase CLI e Java 21 |
| `npm run backup` | cópia do catálogo antigo em `backups/AAAA-MM-DD.json` | — |

No Windows, se `java -version` não mostrar a versão 21, rode antes, no PowerShell:

```powershell
$env:JAVA_HOME = "$env:USERPROFILE\.jdks\temurin-21.0.5"; $env:Path = "$env:JAVA_HOME\bin;$env:Path"
```

## Todo mês

1. **Taxas dos marketplaces.** Confira Shopee, Mercado Livre, TikTok Shop,
   Shein, Temu e Magalu contra as páginas oficiais, usando o prompt do fim
   deste arquivo. Ao atualizar:
   - mude `TAXAS_CONFERIDAS_EM` em `src/domain/defaults.ts` (a data aparece na
     tela, em "Taxas e logística") e a `vigencia` de cada marketplace em `FONTES`;
   - renomeie o bloco `parâmetros de ...` em `src/domain/engine.test.ts`.
2. **Console do Firebase:**
   - leituras e escritas no Firestore (Uso): depois da Fase 4, editar um campo
     custa 1 escrita e nenhuma leitura. Se crescer, investigue;
   - pedidos negados pelas regras (Firestore → Regras → Monitor): aumento
     indica dado fora do limite ou app antigo em uso;
   - Authentication → usuários anônimos: deve crescer devagar, mais ou menos
     um por aparelho ou navegador.
3. `npm audit` e `npm outdated`. Atualize versões menores e de correção, rode
   todos os testes e o build.

## A cada três meses

1. Atualize as dependências maiores (React, Vite, Firebase, vite-plugin-pwa).
   Depois de atualizar o Firebase, rode `npm run test:rules`: a mudança de
   versão do emulador pode alterar o custo das regras.
2. Lighthouse mobile no Chrome (DevTools → Lighthouse) no site publicado. A
   ferramenta não rodou no ambiente da revisão de 11/2026, então registre aqui
   a primeira nota medida.
3. Teste num aparelho dobrável (Fold fechado e aberto): sem rolagem lateral e
   texto legível sem zoom.
4. Restaure um backup num projeto de teste: o JSON tem que ser legível e
   completo.

## A cada publicação

1. `npm run lint`, `npm run format:check`, `npm test`, `npm run test:rules` e
   `npm run build`.
2. Se mexeu em `firestore.rules`: o pior caso do orçamento é impresso pelo
   `test:rules`. Atualize os números no topo do arquivo.
3. Publique as regras **antes** do app quando o app novo depender delas
   (veja `docs/migracao.md`).
4. Abra o site num celular real, calcule um preço em cada marketplace e
   confira que salva e recarrega (indicador "Salvo").

## Prompt para a atualização mensal das taxas

> Preciso atualizar as taxas dos marketplaces. Os parâmetros estão em
> src/domain/defaults.ts e src/domain/engine.ts, e os testes em
> src/domain/engine.test.ts (bloco "parâmetros de DD/MM/AAAA", a data de
> TAXAS_CONFERIDAS_EM).
>
> 1. Para cada marketplace, procure a página oficial de tarifas do vendedor e
>    liste o que mudou desde a data de TAXAS_CONFERIDAS_EM, com o link, o
>    valor antes e o valor depois. Se não achar fonte oficial, diga que não
>    achou; não deduza.
> 2. Só depois que eu aprovar a lista, atualize os valores, FONTES,
>    TAXAS_CONFERIDAS_EM e os testes (renomeie o bloco com a nova data).
> 3. Rode npm test e mostre quais testes mudaram.
