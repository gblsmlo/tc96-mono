# @tc96/helpers

Funções puras usadas pelas apps, pelo core e pela infra. Importe por arquivo: `@tc96/helpers/<arquivo>`; não há barrel `index.ts`.

- Um arquivo por responsabilidade em `src/`, com o nome dela (`days-between.ts`) e o teste em `test/<arquivo>.test.ts`.
- Só funções, e os tipos e constantes que as assinaturas pedem. Sem schema Zod, sem regra de domínio, sem texto de interface: o texto chega por parâmetro, de `@tc96/vocabulary` no ponto de chamada.
- Sem dependência de runtime e sem import de `@tc96/*`.
- Sem relógio escondido: `now` é argumento, nunca `new Date()` dentro de um helper.
- `cipher.ts`, `crypto-key.ts` e `fingerprint.ts` usam Web Crypto e `Buffer`: só código de servidor os importa.

Testes: `bun run --filter '@tc96/helpers' test`.
