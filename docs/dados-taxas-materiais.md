# Dados, taxas e materiais (12/2026)

Resumo do que entrou nesta rodada e dos cuidados para quem for mexer.

## Taxas ajustáveis

- `src/domain/taxas.ts` tem a lista única de campos (`CAMPOS_TAXAS`) com o valor de fábrica. O cálculo e a tela leem dela.
- O que o usuário altera vai em `Preferencias.taxas` (só o que difere do padrão, ex.: `{ "shopee.f1.comissao": 22 }`) e sincroniza com a nuvem.
- Para atualizar um valor de fábrica, mude `padrao` em `CAMPOS_TAXAS` (e `TAXAS_CONFERIDAS_EM` em `defaults.ts`). Quem nunca ajustou aquele campo recebe o novo.
- O motor recebe as taxas em `EntradaResolvida.taxas` (opcional; sem ela vale o padrão). Shopee, TikTok Shop, Shein e a comissão do Mercado Livre usam. Magalu (contrato) e Temu (sem comissão) não têm campos. A tabela de frete do Mercado Livre continua fixa.
- Ao ajustar uma taxa da Shopee ou do TikTok, o aviso de "faixa" (efeito de passar de R$ 80, R$ 50...) é omitido, pois compara com valores antigos de fábrica.

## Materiais

- Lista em `Preferencias.materiais` (até 200). A linha de custo do produto guarda `materialId` e `quantidade`; `valor` é sempre preço × quantidade (4 casas).
- Mudar o preço de um material recalcula as linhas e o custo dos produtos que o usam (`state/acoesConfig.ts`, `domain/materiais.ts`), inclusive a calculadora aberta, com "Desfazer".
- Apagar um material solta as linhas (ficam com o último valor).

## Exportar e importar

- `domain/arquivoDados.ts`: arquivo JSON `{ app: "precificar", formato: 1, ... }`. A leitura valida com as mesmas funções da nuvem. Importar pode **mesclar** (nunca apaga; no mesmo id vale o mais recente) ou **substituir**, e ambos têm "Desfazer".
- O arquivo não leva o registro de visitantes.

## Compartilhar

- `domain/compartilhar.ts` monta o resumo; por padrão só entram preço, resultado, taxas da plataforma, frete e imposto. Custo do produto e despesas internas (inclui a comissão da loja) só com a opção marcada.
- `ui/cartaoImagem.ts` desenha o PNG em `<canvas>`; no celular usa o compartilhamento nativo.

## Firestore

`firestore.rules`: `preferencias` aceita as chaves `taxas` (mapa, até 25) e `materiais` (lista, até 200). O app só envia essas chaves quando há conteúdo. **Publicar as regras antes (ou junto) do app novo**: com as regras antigas, o salvamento do estado é recusado assim que houver uma taxa ou um material.

## Testes de tela

`npm run test:e2e` (Playwright, 320 px e 1280 px). Sobe o app na porta 5199 e bloqueia o Firestore. Na primeira vez: `npx playwright install chromium`.
