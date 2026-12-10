# Orientação dos agents

O `AGENTS.md` passa a ser um índice. Cada assunto que um agent não precisa em toda mudança mora num doc com dono, no formato que `docs/ENV.md` e `docs/TESTING.md` já têm. P1 a P5 estão feitos no working tree, sem commit e sem pull request. Este arquivo é o plano, não uma regra.

Medido no working tree em 2026-12-10. O check agora é `bun run agent-docs:check`. A saída abaixo é a de antes do P1. Uma leitura anterior deu 3141 palavras. O arquivo mudou no meio da auditoria. A seção Tests foi reescrita e as regras de teste da raiz foram para `docs/TESTING.md`. O número que vale é o desta saída.

```
lines	116
words	3139
bytes	21648
## Architecture	142
## Packages and dependencies	354
## Comments	285
## The template	326
## Dev environment tips	453
## Database	187
## Auth	967
## Environment variables	62
## Tests	79
## Commands and PRs	167
bullets_120_or_more	4
bullet	L23	123
bullet	L78	293
bullet	L79	205
bullet	L80	189
broken_links	3
history_links	0
overlap12_total	0
```

Os três links quebrados apontavam para o `TESTING.md` da raiz. O P1 tirou essas frases de `AGENTS.md`, `README.md`, `docs/TESTING.md` e do `CHANGELOG.md`. A fonte é `docs/TESTING.md`. O link `TESTING.md` dentro de `docs/ARCHITECTURE.md` continua válido. Ele resolve para `docs/TESTING.md`.

A revisão por agente saiu do template nesta execução, antes do P2. O `CHANGELOG.md` ganhou `5.0.0` com a ação no projeto, e `.tc96-template.json` foi para `5.0.0`. O P1 não edita prompt de review. O P5 não edita `common.md`. Os dois arquivos saíram com a pasta.

## O que os números deixaram de fora

Quatro portões foram escritos antes da medição. Nenhum disparou.

- Mais de 400 linhas. O arquivo tem 116.
- A seção Auth acima de 40% das palavras. 967 de 3139 é 30,8%.
- Cinco ou mais linhas copiadas. A sobreposição de prosa é 0.
- Uma pergunta de lugar que exija mais de dois arquivos além do `AGENTS.md`. Import de um domínio abre a seção 4 de `docs/ARCHITECTURE.md` e o README de `@tc96/boundaries`. São dois.

A decisão que os números sustentam veio depois. Auth tem 514 palavras a mais que a seção seguinte (Dev environment tips, 453) e guarda três dos quatro bullets com 120 palavras ou mais (293, 205, 189). Só essa seção ganha doc novo. Database não ganha doc. O README de `@tc96/database` e a seção 6 de `docs/ARCHITECTURE.md` já dizem os comandos. O `AGENTS.md` deixa de repetir.

Um 12-grama com os links ainda no texto achou 12 janelas. Eram os mesmos rótulos de seção entre o `AGENTS.md` e o `TESTING.md` da raiz, não uma regra copiada. O probe tira fence, código entre crases e o link inteiro, rótulo incluído, e aí tokeniza com `[A-Za-z0-9_@./:+-]{2,}`. Essa é a conta que entra no gate. Voltar a contar o rótulo do link reprova o índice, que é o formato certo.

O limite de uma seção que sai do arquivo é o tamanho das seções que já são índice. Environment variables tem 62 palavras. Tests tem 79. Auth fecha em 80. Database fecha em 70, porque aponta para menos seções.

## PRs

Ordem: P1, P2, P3, P4, P5. Cada um sai do anterior. Nenhum sai do trunk em paralelo, porque P3, P4 e P5 editam `AGENTS.md`, e P2 só entra no CI com `broken_links` em 0.

Os cinco esperam review antes do merge. P2 muda o job que todo pull request roda. Os outros mudam o que o agent lê.

Fora deste plano ficam Packages (354), Comments (285), Dev environment tips (453), The template (326) e Commands and PRs (167). São a única cópia, e cada uma está abaixo do vão de 514 palavras. Um plano seguinte só se uma delas passar de 800 palavras ou ganhar um bullet acima de 180.

### P1. Some o ponteiro para o `TESTING.md` da raiz

Feito no working tree. Sem commit.

- [x] Depende de `docs/TESTING.md` continuar sendo a fonte.
- [x] Arquivos: `AGENTS.md`, `README.md`, `docs/TESTING.md` e `CHANGELOG.md`. O arquivo da raiz permanece apagado. ADR-0013 fica. Ele cita o caminho antigo como história. O prompt de review saiu com a pasta `.github/agent-review/`.
- [x] A mudança: cada uma dessas frases nomeia só `docs/TESTING.md`. A seção Tests do `AGENTS.md` já apontava as âncoras.
- [x] O que se vê: o probe imprime `broken_links	0` e sai 0.
- [x] Unitário: `overlap12_total` continua 0.
- [x] Ao vivo: `AGENTS.md`, `README.md`, `docs/TESTING.md` e `CHANGELOG.md` não citam o `TESTING.md` da raiz. As âncoras da seção Tests abrem `docs/TESTING.md`.
- [x] Métrica: `broken_links` foi de 3 para 0.

### P2. O probe passa a ser o job `static`

Feito no working tree. Sem commit. A saída do `bun run agent-docs:check` casou com a do probe, campo a campo, e o probe foi apagado.

- [x] Depende de P1.
- [x] Arquivos: `scripts/check-agent-docs.ts`, `scripts/check-agent-docs.test.ts`, os scripts `agent-docs:check` e `ci:static` no `package.json` da raiz, a linha do job em `docs/CI.md`, a linha correspondente no README de `@tc96/affected-tests`.
- [x] A mudança: o mesmo algoritmo, em Bun. `ci:static` roda o format, o teste do check e o check.
- [x] Unitário: `bun test scripts/check-agent-docs.test.ts` passou, 3 testes. Link quebrado falha. Doze tokens de prosa copiados falham. O mesmo texto só no rótulo do link passa.
- [x] Ao vivo: `bun run agent-docs:check` sai 0, com `broken_links	0` e `overlap12_total	0`.
- [x] Métrica: a saída casou com o probe. O teto de palavras ainda não arma.

### P3. A arquitetura aponta para a seção que responde

Feito. `words` foi de 3133 para 3153, mais 20, abaixo do teto de 40. `broken_links` 0. `overlap12_total` 0.

- [x] Depende de P2.
- [x] Arquivo: a seção Architecture do `AGENTS.md`.
- [x] A mudança: arquivo dentro de `features/<capability>/` aponta para as seções 7.3 e 4.1. O que um domínio importa aponta para a seção 4 e para o README de `@tc96/boundaries`. A seção 1.1 continua no bullet das skills.
- [x] O check resolve as âncoras. A seção 7.3 abre em `features/auth/`. A seção 4 abre na tabela dos kinds.

### P4. Database deixa de repetir o README

Feito. A seção Database ficou com 56 palavras, abaixo de 70. O arquivo foi de 3153 para 3022. O teto era 3153 menos 187 mais 70, ou seja 3036.

- [x] Depende de P3.
- [x] Arquivos: a seção Database do `AGENTS.md` e a frase de migrations na seção 6 de `docs/ARCHITECTURE.md`.
- [x] O `AGENTS.md` aponta. A seção 6 deixa de devolver os comandos ao `AGENTS.md` e continua dizendo que o processo da api não aplica migration.
- [x] O check sai 0 e `overlap12_total` é 0. "Nunca escreva SQL de rollback à mão" continua em "Como uma tabela muda". O serviço `migrate` antes da api continua em "Deploy".

### P5. Auth ganha fonte e sai do arquivo sempre carregado

Feito. A seção Auth ficou com 63 palavras. O arquivo foi de 3022 para 2118. O teto era 3022 menos 967 mais 80, ou seja 2135. `bullets_120_or_more` ficou em 1, o bullet do catalog na linha 24.

- [x] Depende de P4.
- [x] Arquivos: `docs/AUTH.md` e a seção Auth do `AGENTS.md`. `apps/api/AGENTS.md` continua sendo o mapa da api.
- [x] `docs/AUTH.md` está em pt-BR, uma seção por assunto. O `AGENTS.md` só aponta, no formato de Environment variables.
- [x] O check sai 0. `overlap12` com `docs/AUTH.md` é 0.
- [x] A seção 2 diz que `{ auth: true }` sem sessão responde 401. `apps/api/AGENTS.md` continua dizendo o mesmo.

## Fechamento

Medido de novo com `bun run agent-docs:check`, saída 0, no working tree depois do P5.

```
lines	120
words	2118
bytes	14956
## Architecture	162
## Packages and dependencies	354
## Comments	285
## The template	326
## Dev environment tips	453
## Database	56
## Auth	63
## Environment variables	62
## Tests	75
## Commands and PRs	165
bullets_120_or_more	1
bullet	L24	123
broken_links	0
history_links	0
overlap12_total	0
```

Os tetos que o plano escreveu, lidos nessa saída:

- Database 56, teto 70. O arquivo no P4 foi de 3153 para 3022. O teto do arquivo era 3036.
- Auth 63, teto 80. O arquivo no P5 foi de 3022 para 2118. O teto do arquivo era 2135.
- Um bullet com 120 palavras ou mais, o do catalog, linha 24, 123 palavras.
- `overlap12` com `docs/AUTH.md` é 0. `broken_links` é 0, então as âncoras de Architecture, Database, Auth, Tests, Environment variables e Commands resolvem.

O check imprime esses números e não falha se um teto estourar. Foi o que o P2 deixou escrito.

Ao vivo, no arquivo, não na conta:

- `docs/ARCHITECTURE.md` seção 7.3 começa com `features/auth/` como referência. A linha `domain` da seção 4 diz que um domínio importa `contract` e nunca `infra`.
- `packages/infra/database/README.md` ainda diz "Nunca escreva SQL de rollback à mão" em "Como uma tabela muda", e o serviço `migrate` roda antes da api em "Deploy". A seção 6 de `docs/ARCHITECTURE.md` manda os comandos para esse README e diz que o processo da api não aplica migration.
- `docs/AUTH.md` seção 2 diz que `{ auth: true }` sem sessão responde 401. `apps/api/AGENTS.md` diz o mesmo.
- `AGENTS.md`, `README.md`, `docs/TESTING.md` e `CHANGELOG.md` citam `docs/TESTING.md`. Nenhum cita o `TESTING.md` da raiz.

Os cinco pull requests do plano não foram abertos. Os arquivos que eles tocariam também carregam o trabalho de env e de testes que já estava sujo, e o plano para antes do merge, na review.

## O que continua sem prova

- Se um agent obedece melhor. As contas medem tamanho, link e cópia literal.
- Se `docs/AUTH.md` e `apps/api/AGENTS.md` dizem a mesma coisa fora do 401 de `{ auth: true }`. Os dois estão em português. O check não compara os dois, porque o `AGENTS.md` da raiz não aponta para o da api.
- O `AGENTS.md` do usuário em `/Users/gabs/AGENTS.md` (145 linhas, 1170 palavras, 6896 bytes). Ele carrega junto e este repositório não mexe nele.
- Os `AGENTS.md` de `packages/ui/src/components/{text,gauge,icon-frame}` e o de `.specs/history/tc96-core`. O da história descreve outro repositório. O da raiz não aponta para `.specs/history/`.
