Status: Draft

# W11: Auditoria de segurança da baseline

## Resultado

A segurança que todo projeto herda foi atacada por um auditor independente, de ponta a ponta, e cada achado foi corrigido ou aceito por escrito pelo dono.

## Issues

Fecha #80, #118, #136 e as conferências dela (#161 a #166).

## Estado de hoje

- Cada wave de W2 a W9 tem a própria auditoria, restrita ao diff dela. Nenhuma olha o conjunto.
- Os apps não enviam cabeçalhos de segurança (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`): a busca por eles no código dos apps não achou nada.
- A #80 lista as nove jornadas de auth a provar no navegador.

## Em escopo

- A auditoria do conjunto, pelo protocolo de [../../process/audit.md](../../process/audit.md), com esta lista mínima:
  - cada cookie: nome, `HttpOnly`, `Secure`, `SameSite`, `Domain`, `Path`, duração, em http local e em https com domínio compartilhado;
  - sessão: fixação, renovação, fim no sign-out e na redefinição de senha;
  - origem: CORS e checagem de `Origin` em toda rota que muda algo;
  - redirecionamento: nenhum destino externo aceito depois do sign-in;
  - permissão: 401 e 403 de toda rota do inventário, e o filtro por organização de toda consulta;
  - tenant: uma organização nunca lê nem escreve o dado de outra;
  - segredos e env: nada de servidor no bundle do navegador (`bun run ci:env-leak`);
  - abuso: os limites por IP e por e-mail, e as respostas que não revelam se um e-mail existe;
  - cabeçalhos de segurança dos três apps.
- As nove jornadas da #80 como specs de navegador.
- #118: os cenários que juntam duas regras, divididos.
- A correção de cada achado `Blocker` e `Major`.

## Fora de escopo

- Teste de invasão em um ambiente publicado: o scaffold não tem um.
- Dependências com vulnerabilidade conhecida, além do que o CI já confere.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W11-AC1 | O relatório cobre cada item da lista mínima, com o que foi rodado | o relatório em `docs/audits/` |
| W11-AC2 | Veredito `PASS`: nenhum `Blocker`, nenhum `Major` | o relatório |
| W11-AC3 | As nove jornadas da #80 passam no navegador, sem `fixme` | `bun run test:e2e` |
| W11-AC4 | Os três apps respondem com os cabeçalhos de segurança decididos | integração, lendo os cabeçalhos |
| W11-AC5 | Cada cenário de `test-cases/` tem um veredito e uma prova, ou uma lacuna escrita | `test-cases/` |
| W11-AC6 | As conferências da #136 (#161 a #166) estão fechadas | o board |

## Decisões em aberto

| # | Pergunta | Quem decide |
| --- | --- | --- |
| 1 | Qual política de `Content-Security-Policy` o scaffold entrega: uma restrita que o projeto afrouxa, ou só o relatório? | dono |

## Itens abertos

- O auditor roda no nível de raciocínio mais alto liberado (AUD-08).
