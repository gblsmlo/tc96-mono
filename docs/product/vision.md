# Visão do produto

## Em uma frase

O tc96-mono é o scaffold de aplicações em monorepo: um projeto novo nasce de uma cópia dele já com api, admin, site, autenticação com organizações, permissões, testes e regras de dependência que o próprio repositório prova. O projeto que precisar leva também um app de celular e um de desktop.

## Para quem

Para quem começa um produto e não quer decidir de novo a base: a pessoa que inicia o projeto com a skill `project-init` e os agentes que constroem as primeiras funcionalidades sobre ele.

## Princípios

1. **O projeto é dono da cópia.** Depois do início, o projeto não recebe atualização do scaffold. O tc96-mono segue evoluindo sozinho, para os projetos seguintes.
2. **A baseline é rígida.** O que está aqui vale para todo projeto: quem inicia não escolhe pedaço da segurança nem da estrutura. A única escolha são os apps opcionais, `apps/mobile` e `apps/desktop`: o projeto leva nenhum, um ou os dois ([0020](../decisions/0020-optional-native-apps.md)).
3. **Só entra o que é base.** Uma funcionalidade de um produto específico não mora no scaffold. Um exemplo fica só enquanto ensina o formato de uma capacidade.
4. **O repositório prova o que afirma.** Uma regra tem um teste, um lint ou um cenário em `test-cases/`; uma regra sem prova é uma lacuna escrita.
5. **A documentação é o ponto de partida.** A estrutura de `docs/` deste repositório é a que o projeto novo recebe.

## O que ele não é

- Não é uma biblioteca publicada nem uma dependência que o projeto atualiza.
- Não é um template de app único: cobre o monorepo com api, admin e site, e os apps nativos são opcionais.
- Não é um produto: não tem domínio de negócio próprio além dos exemplos.

## Baseline da fase Foundation

O que precisa existir e estar auditado quando a fase fecha. O estado é o de `main` em 2026-12-16.

| Item | Estado | Fecha em |
| --- | --- | --- |
| Cadastro, sign-in e redefinição de senha no site | existe; faltam as regras da issue #136 | [W3](../waves/foundation/W3-register-sign-in-reset.md) |
| Admin sem tela de login, com redirecionamento ao site e volta à página pedida | existe; a prova de navegador está vermelha | [W1](../waves/foundation/W1-green-nightly.md) |
| Sessão única para site e admin, com cookie auditado | parcial: sessão de 7 dias, sem sair no site | [W2](../waves/foundation/W2-shared-session.md) |
| A api só responde às origens do site e do admin | parcial: o CORS só admite o site, sem checagem de origem fora de `/api/auth/*` | [W4](../waves/foundation/W4-cross-origin.md) |
| Isolamento por tenant no banco | existe; faltam as guardas da issue #52 | [W5](../waves/foundation/W5-tenant-isolation.md) |
| Organização, membros e convite (Better Auth) | plugin ligado e papéis `owner`, `admin`, `member`; nenhuma tela cria organização | [W6](../waves/foundation/W6-organization-onboarding.md) |
| Workspaces e admin | não existe; o plugin roda sem teams | [W7](../waves/foundation/W7-workspaces-and-admin.md) |
| Permissão por rota | existe na api (401 e 403); o admin só conhece a recusa depois da resposta | [W8](../waves/foundation/W8-route-permissions.md) |
| Segurança auditada de ponta a ponta | não feita | [W11](../waves/foundation/W11-security-audit.md) |
| Início de projeto pela skill `project-init` | não existe | [W12](../waves/foundation/W12-init-ready.md) |

## Orçamentos

| ID | Orçamento | Como se mede |
| --- | --- | --- |
| BUD-01 | Um projeto recém-iniciado passa em `bun run check` sem nenhuma edição | o comando, logo depois do início |
| BUD-02 | `bun run check` termina em até 2 minutos na máquina de desenvolvimento | o tempo do comando |
| BUD-03 | O nightly da `main` fica verde | o workflow `nightly` |

BUD-02 é uma proposta: o `README.md` fala em cerca de 50 s para o projeto novo, e o valor final é do dono.
