Status: Draft

# W9: Família de auth fechada

## Resultado

A família de auth tem um nome só, com subpaths, a api envia e-mail de verdade em produção, e os documentos de auth dizem o que o código faz.

## Issues

Fecha #167, #168 e #169.

## Estado de hoje

- A família são cinco pacotes com traço: `@tc96/auth-schemas`, `-config`, `-api`, `-actions`, `-hooks`. O dono pediu uma família com subpaths, por papel (2026-12-11).
- A api se recusa a subir em produção sem provedor de e-mail, e nenhum está ligado; `@tc96/resend` existe e não tem consumidor.
- Dois documentos contradizem o código: `packages/auth/actions/README.md` ainda descreve o proxy de auth do admin, e `apps/admin/src/features/auth/AGENTS.md` diz que o CORS só admite o site.

## Em escopo

- #167: os imports `@tc96/auth/schemas`, `/config`, `/api`, `/actions`, `/hooks` em todo workspace, nas listas do `.oxlintrc.json`, no `catalog` e nos testes que fixam as entradas.
- #168: o provedor de e-mail de produção ligado ao `composeAuth`.
- #169: os dois documentos corrigidos.
- Uma ADR nova que substitui a 0003, com a forma da família.

## Fora de escopo

- Qualquer mudança de comportamento da auth.
- Modelos de e-mail com marca: o projeto escreve os dele.

## Critérios de aceite

| ID | Critério | Prova |
| --- | --- | --- |
| W9-AC1 | Nenhum nome `@tc96/auth-` sobra fora do `CHANGELOG.md` e das ADRs | `git grep` |
| W9-AC2 | `bun run check` e a suíte de navegador passam sem mudança em teste de comportamento | os comandos e o diff dos testes |
| W9-AC3 | Com as variáveis do provedor, a api sobe em produção e envia o e-mail de verificação | integração com o cliente do provedor trocado por um duplo; um envio real conferido à mão |
| W9-AC4 | Sem as variáveis, a api continua se recusando a subir em produção | o teste que já existe |
| W9-AC5 | Os dois documentos de #169 batem com o código | a auditoria, item "Deriva da documentação" |
| W9-AC6 | A ADR que substitui a 0003 está `Accepted` | a ADR |

## Decisões em aberto

| # | Pergunta | Quem decide |
| --- | --- | --- |
| 1 | Qual provedor de e-mail em produção? A #168 deixa a pergunta aberta; `@tc96/resend` é o candidato que já está no repositório. | dono |

## Itens abertos

- A #167 pede para entrar depois da #136 ou ser rebaseada sobre ela: por isso esta wave depende da W4.
