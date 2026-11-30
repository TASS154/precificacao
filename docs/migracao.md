# Migração para dados por usuário

Antes, todo mundo usava um único catálogo público em `precificacao/catalogo`.
Qualquer pessoa podia ler, sobrescrever ou apagar tudo, e todos os clientes
viam o mesmo formulário, os mesmos produtos e os mesmos impostos.

Agora cada navegador entra com **login anônimo** do Firebase (sem tela de
cadastro) e guarda os próprios dados:

| Caminho | Conteúdo |
|---|---|
| `usuarios/{uid}/estado/atual` | formulário e preferências |
| `usuarios/{uid}/produtos/{id}` | produtos |
| `usuarios/{uid}/simulacoes/{id}` | simulações |

O formato dos documentos não mudou, só o caminho.

## A ordem importa

- Se as regras novas saírem **antes** do app novo, o app atual quebra.
- Se o app novo sair **antes** das regras, ele não consegue gravar.

Por isso as regras saem em duas etapas.

## Antes de começar

1. **Backup:** `npm run backup` (gera `backups/AAAA-MM-DD.json`).
2. **Projeto compartilhado:** `firebase deploy --only firestore:rules`
   substitui as regras do projeto `ak-reis-prime` inteiro. Se esse projeto
   atende outros apps, junte as regras deles neste arquivo antes de publicar.
3. **Login anônimo:** no console do Firebase, abra Authentication, depois
   "Método de login", e ative **Anônimo**.
4. **Chave de API:** se a chave do app tiver restrição de sites (Google Cloud,
   "Credenciais"), confirme que o domínio da Vercel está liberado e que a
   *Identity Toolkit API* está entre as APIs permitidas. Sem isso o login
   anônimo falha.

## Passo a passo

**(a) Publicar a etapa A das regras.** O arquivo já é o `firestore.rules`:

```
npm run test:rules
firebase deploy --only firestore:rules
```

A etapa A libera `usuarios/{uid}/...` só para o dono e mantém o caminho
antigo exatamente como estava. O app que está no ar continua funcionando.

**(b) Publicar o app novo na Vercel** (merge da branch e deploy normal).

Na primeira abertura em cada aparelho, se a conta ainda não tem dados na
nuvem e o aparelho tem dados no navegador, o app envia os dados do aparelho.
O catálogo antigo **não** é copiado automaticamente, porque ele mistura dados
de várias pessoas.

**(c) Pedir aos clientes que abram o app.** Quem quiser os produtos da lista
antiga usa Menu → Produtos → **Importar catálogo antigo**. Produtos que a
pessoa já tem, com o mesmo identificador, não são substituídos.

Atenção: o login anônimo fica salvo **no navegador**. Outro navegador ou
outro aparelho é outra conta, com dados separados. Limpar os dados do site
também cria uma conta nova. Os dados da conta antiga continuam na nuvem, mas
não há como voltar a eles sem login com e-mail.

**(d) Publicar a etapa B** (alguns dias depois de todos terem aberto o app
novo):

```
copy firestore.rules.etapa-b firestore.rules
npm run test:rules
firebase deploy --only firestore:rules
```

Anote a data no topo do arquivo. Na etapa B o caminho antigo fica somente
leitura (só para a importação) e a coleção `visitantes` deixa de ser
acessível.

**(e) 30 dias depois da etapa B:**

1. `npm run backup`.
2. Apague o bloco "CAMINHO ANTIGO" de `firestore.rules`, publique e rode
   `npm run test:rules`.
3. Em `src/flags.ts`, mude `IMPORTAR_CATALOGO_ANTIGO` para `false`, publique o
   app e depois apague o código marcado com essa chave.
4. No console do Firebase, apague `precificacao/catalogo/visitantes` (nomes de
   pessoas, dado pessoal) e, se não for mais usar, `precificacao/catalogo`.
5. Ajuste `scripts/backup-firestore.mjs` para ler `usuarios/` com uma
   credencial de administrador, porque as regras novas não deixam um script
   sem login ler os dados de todos.

## Testes

- `npm run test:rules` testa as duas etapas
  (`tests/rules/usuarios.test.ts`): a dona lê e grava; a usuária A não lê nem
  grava nos dados de B; sem login nada é lido; e o caminho antigo se comporta
  como em cada etapa.
- `npm test` confere que `firestore.rules.etapa-b` é igual à etapa A fora do
  bloco do caminho antigo (`tests/etapas.test.ts`).
