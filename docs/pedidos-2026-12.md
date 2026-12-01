# Pedidos de dezembro de 2026

Origem: áudios e vídeos da cliente (19/11, 28/11 e 30/11).

| Pedido | O que foi feito |
|---|---|
| Botão flutuante some no celular estreito | O "+" flutuante saiu. No celular há uma barra fixa embaixo (Produtos, Simulações, Guardar) que cabe em 280 px; no computador os atalhos ficam no cabeçalho. |
| Comissão sobre o valor de saque (Shopee/TikTok) | Em "Outras despesas", o botão "Gestor" virou **Comissão da loja**: 10% (editável) sobre o repasse, isto é, preço menos comissão e taxa fixa da plataforma, antes de imposto e custo. Ex.: Shopee R$ 50 → saque R$ 35,50 → comissão R$ 3,55. |
| Kits (3, 5, 10…) | Na tela Custo, seção **Kits**: unidades, embalagem do kit e perda (padrão 0). Custo do kit = unidades × custo da unidade sem embalagem unitária + embalagem do kit. Os kits ficam no produto salvo e aparecem no seletor de produto e na lista. |
| Produtos em lista, não em quadradinhos | Lista de cima para baixo (nome, imposto, custo, kits, Editar/Excluir), com opção "Grade". A escolha fica gravada no aparelho. |
| Simulações separadas dos produtos | Janela própria "Simulações salvas", com abas Preço e Lucro. |
| Seletor de produto mostra pouca coisa | Mostra até 12 produtos (com os kits) e "Ver todos os N". |
| Simulações sumiam (vídeo de 28/11) | Era o defeito das regras antigas, que recusavam toda simulação, corrigido na revisão de novembro. A versão publicada em 30/11 já grava. |

Também: cabeçalho fixo com Preço/Lucro/Custo e indicador "Salvo"; campos de valor selecionam o "0,00" ao tocar (digitar substitui); botão "Novo produto" ao editar um custo.

## Publicação

As regras ganharam o campo `kits` no produto. **Publique as regras antes do app**;
senão, salvar um produto com kit é recusado e o app mostra "Sem conexão".

```
firebase deploy --only firestore:rules
```
