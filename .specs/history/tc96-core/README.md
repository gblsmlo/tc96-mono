# tc96-core

> **Arquivado em 2026-11-14.** O tc96-core deixou de ser a fonte única publicada no npm: o dono decidiu que o [tc96-mono](https://github.com/gblsmlo/tc96-mono) é o template de partida que cada SaaS novo copia e passa a possuir (ADR-0007 do tc96-mono, `.specs/adr/0007-tc96-mono-as-kickoff-template.md`), com o Bun como runtime e toolkit (ADR-0008). A família de auth e o tooling deste repositório foram copiados para o tc96-mono a partir do commit `bed02db` do branch `feat/core-architecture` (feature TPL-01). Nada daqui foi publicado no npm. Este repositório fica como histórico; as decisões novas vivem em `tc96-mono/.specs/`. Ele volta a ser publicado só se o gatilho da ADR-0007 disparar: dois ou mais produtos em produção pagando a mesma correção duas vezes num trimestre, ou uma correção de segurança aplicada à mão em mais de um repositório.


A fonte única (SSOT) do backend da fábrica tc96: os pacotes que todo projeto feito a partir do [tc96-mono](https://github.com/gblsmlo/tc96-mono) consome como dependência npm (`@tc96/core-<domínio>`), em vez de carregar uma cópia. O frontend tem o seu próprio SSOT, o [tc96-parttens](https://github.com/gblsmlo/tc96-parttens) (em breve `tc96-ui`), que instala fonte.

Estado em 2026-11-14: a família auth está pronta na versão `0.1.0` (seis pacotes e a fachada `@tc96/core-server`), mas ainda não foi publicada no npm (a release `core-auth-v0.1.0` é a T22 do ROADMAP); o tc96-mono já a usa pelos tarballs de `vendor/tc96-core/`. O plano está em `.specs/`:

| Documento | O que é |
| --- | --- |
| `.specs/ROADMAP.md` | as fases da fábrica (fundação, auth, lemind, infra, ui, scaffolding) e as lacunas para o dono |
| `.specs/ARCHITECTURE.md` | a arquitetura do monorepo: os kinds, a plataforma por entrada, o manifesto `tc96`, a matriz de dependências e onde vai um código novo |
| `.specs/adr/` | as decisões que duram: distribuição como dependência npm (0001), tabelas como fábrica adotada pelo consumidor (0002), auth como família de pacotes por responsabilidade (0003), toolchain nativo do Bun com as regras como testes (0004), a fachada `@tc96/core-server` (0005), kinds, manifesto e tooling (0006) |
| `.specs/features/CORE-01-auth/` | o lado servidor da família auth (`schemas`, `config`, `api`) e a adoção pela api e pelo banco do tc96-mono |
| `.specs/features/CORE-03-auth-client/` | o lado cliente (`actions`, `hooks`, `forms`) e a adoção pela web do tc96-mono, com a UAT de e-mail |
| `.specs/features/CORE-02-consumer-check/` | o teste redundante: o tc96-mono como consumidor de teste de toda release do core |
| `.specs/features/CORE-04-architecture/` | o manifesto `tc96`, as fronteiras, os kits, o release por família e o corte servidor/cliente |

Primeira fase pronta quando: a família `auth` está publicada no npm e o tc96-mono autentica por e-mail com o formulário e a api do core.

## Layout

Cada workspace declara a família, o kind (`core`, `sdk`, `client`, `runner`, `kit`) e a plataforma de cada entrada no campo `tc96` do seu `package.json` (ADR-0006). O `AGENTS.md` explica cada kind e onde vai um código novo.

```
packages/
  auth/                     família auth (release em lockstep, tag core-auth-vX.Y.Z)
    schemas/                @tc96/core-auth-schemas   core    ./tables, ./validators (isomorphic)
    config/                 @tc96/core-auth-config    sdk     . (server): createAuth, authEnv
    api/                    @tc96/core-auth-api       sdk     . (server): o plugin Elysia
    actions/                @tc96/core-auth-actions   client  . (browser), ./server (server: proxyAuthRequest, fetchSessionUser, loginUrl)
    hooks/                  @tc96/core-auth-hooks     client  . (browser): os hooks React
    forms/                  @tc96/core-auth-forms     client  . (browser): SignInForm e SignUpForm com a UI do consumidor
    testing/                @tc96/core-auth-testing   kit     privado: schema e migrations de fixture da família
  core-server/              @tc96/core-server         sdk     . (server): a fachada do lado servidor da família auth (ADR-0005)
  config/                   @tc96/config              kit     privado: o tsconfig compartilhado
  tooling/                  tudo privado, nunca publicado
    boundaries/             @tc96/boundaries          runner  as regras de dependência lidas do manifesto; gera bunfig.toml [lint]
    package-checks/         @tc96/package-checks      kit     checkPackedTarball e checkEntries, o leitor do manifesto e os scans
    test-kit/               @tc96/test-kit            kit     createPgliteDb e os preloads de happy-dom e Testing Library
    release/                @tc96/release             runner  o release por família, com o registro derivado do manifesto
    consumer-check/         @tc96/consumer-check      runner  a casa da CORE-02, ainda sem código
.specs/                     roadmap, arquitetura, ADRs e features
```

## Comandos

```bash
bun install
bun run check          # build + formato + typecheck + test + test:tooling: o que o CI roda
bun run build          # dist/ de cada pacote publicado, um bundle por entrada com o alvo da sua plataforma, mais os .d.ts
bun run typecheck      # tsc --noEmit em cada workspace
bun run test           # bun test em cada workspace fora de packages/tooling/*
bun run test:tooling   # bun test em packages/tooling/*: fronteiras, kits e release
bun run pack:check     # só os pack tests (bun pm pack de cada pacote publicado)
bun run lint:generate  # regenera a região gerada de bunfig.toml [lint] a partir dos manifestos
bun run format         # bun fmt (estilo em bunfig.toml [fmt])
bun run format:check   # bun fmt --check
bun run release -- --dry-run                                # o release da família auth, sem criar a release
bun packages/tooling/release/src/cli.ts --list auth         # os membros da família, na ordem de publicação
```
