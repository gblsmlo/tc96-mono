# Auditoria independente

Toda wave passa por uma auditoria antes de o dono vê-la. O trabalho da auditoria é tentar provar que a entrega está errada.

## Regras de independência

| ID | Regra |
| --- | --- |
| AUD-01 | O auditor é uma sessão ou um agente diferente do implementador e do planejador daquela wave, iniciado em contexto novo. |
| AUD-02 | O auditor recebe só arquivos: a spec da wave, a nota de entrega, as guidelines, as ADRs, a visão geral da arquitetura e a branch. Não recebe a conversa do implementador nem um resumo dela. |
| AUD-03 | O auditor só lê o código. Escreve um arquivo: o relatório. Não corrige, não refatora e não sugere patch além de uma linha por achado. |
| AUD-04 | O implementador não edita um relatório de auditoria. A discordância vai em "Resposta do implementador" e é decidida pelo dono. |
| AUD-05 | A reauditoria depois de um `FAIL` é feita por outro auditor, de novo em contexto novo, que recebe também o relatório anterior. |
| AUD-06 | O auditor confere as afirmações por conta própria. Uma frase da nota de entrega é uma afirmação, não uma evidência: o auditor roda os comandos de novo e lê o código. |
| AUD-07 | Todo achado cita um critério de aceite, um cenário de `test-cases/`, uma regra de `AGENTS.md` ou de uma guideline, ou uma regra `AUD-*`, e um local (`arquivo:linha`) ou um passo reproduzível. Sem os dois, é uma observação. |
| AUD-08 | Quando agentes fazem a auditoria, o auditor roda no nível de raciocínio mais alto que o dono liberou para revisão adversarial, nunca abaixo do nível do implementador. |

## O que o auditor confere

Nesta ordem. Um bloqueio achado cedo não interrompe o resto: o relatório é completo.

1. **Escopo**: o diff contém o que o "Em escopo" da spec lista e nada do "Fora de escopo". Um acréscimo não pedido é um achado.
2. **Critérios de aceite**: cada um reproduzido pelo auditor, rodando o app ou o teste, e não lendo a nota de entrega.
3. **Comandos de autoconferência**: rodados de novo; a saída é comparada com a nota de entrega.
4. **Provas**: cada teste que afirma um critério falha quando o critério é falso. Um teste que passa com a regra quebrada é um achado.
5. **Regras**: as de [`AGENTS.md`](../../AGENTS.md), do `AGENTS.md` de cada pasta tocada e das guidelines que o diff alcança.
6. **Arquitetura**: as regras de dependência de [../architecture/overview.md](../architecture/overview.md) e o `bun run lint`.
7. **Segurança**, para toda wave que toca auth, sessão, cookie, origem, permissão ou banco: os atributos de cada cookie, as origens aceitas, o 401 e o 403 de cada rota tocada, e o filtro por organização de cada consulta.
8. **Regressão**: os roteiros de demo das waves anteriores e o `bun run test:e2e` ainda passam.
9. **Acessibilidade e teclado**, para toda wave que cria ou muda tela: percorrer a tela nova só com o teclado e com `forced-colors` ativo.
10. **Deriva da documentação**: onde o código e um documento discordam, qual dos dois está errado.

## Severidade

| Severidade | Significa | Efeito |
| --- | --- | --- |
| Blocker | Um critério de aceite falha, um dado de uma organização vaza para outra, uma sessão ou permissão pode ser contornada, ou uma regra marcada obrigatória na spec é quebrada | Veredito `FAIL` |
| Major | Uma regra é quebrada com efeito visível para o usuário ou para um projeto recém-iniciado | Veredito `FAIL`, salvo se o dono aceitar por escrito no relatório |
| Minor | Uma regra é quebrada sem efeito visível, ou um problema de manutenção | Veredito `PASS WITH NOTES`; vai para a spec da próxima wave |
| Observation | Algo que vale saber, sem regra por trás | Não muda o veredito |

## Vereditos

- `PASS`: nenhum achado acima de Observation.
- `PASS WITH NOTES`: só achados Minor.
- `FAIL`: ao menos um Blocker, ou um Major que o dono não aceitou.

## Modelo do relatório

Salvo em `docs/audits/W<n>-audit-<k>.md`, com `k` começando em 1.

```markdown
# Auditoria W<n>, rodada <k>

- Data:
- Auditor: <agente ou pessoa; o modelo, se for agente>
- Commit auditado: <hash>
- Veredito: PASS | PASS WITH NOTES | FAIL

## Entradas recebidas

<lista de arquivos e a branch; confirma a AUD-02>

## Critérios de aceite

| ID | Resultado | Como foi conferido |
| --- | --- | --- |

## Comandos rodados de novo

<comando, resultado, trecho relevante da saída literal>

## Achados

| # | Severidade | Regra ou critério | Local | O que está errado | Evidência |
| --- | --- | --- | --- | --- | --- |

## Observações

## Não conferido

<o que não pôde ser conferido e o que faltou>

## Resposta do implementador

<deixado vazio pelo auditor>
```

## Contrato do pedido a um agente auditor

O pedido feito a um agente auditor contém só:

- O papel e as regras: este arquivo.
- Os caminhos a ler: a spec da wave, a nota de entrega, as guidelines, as ADRs, a visão geral.
- A branch e o commit a auditar.
- A instrução de escrever o relatório no caminho do modelo e nada mais.

Ele não contém a opinião do planejador nem do implementador sobre a entrega.
