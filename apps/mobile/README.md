# @tc96/mobile

O app de celular, em Expo (React Native), para iOS e Android: o login e a lista de tasks da organização ativa. É opcional: um projeto sem app de celular apaga esta pasta e deixa `MOBILE_APP_SCHEME` sem valor na api.

## Variáveis

| Variável | Onde | Valor |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `apps/mobile/.env` | o endereço da api visto pelo aparelho. Num aparelho, `localhost` é o próprio aparelho: use o IP da máquina na rede (`http://192.168.0.10:3001`) |
| `MOBILE_APP_SCHEME` | `apps/api/.env` | `tc96`, o `scheme` do `app.json` |

O valor de `EXPO_PUBLIC_API_URL` entra no bundle e é público.

## O esquema

O esquema aparece em três lugares, com o mesmo valor: `scheme` no `app.json`, `APP_SCHEME` em `src/config/constants.ts` e `MOBILE_APP_SCHEME` na api. O teste `test/config.test.ts` confere os dois primeiros. Num projeto novo, troque os três, e os identificadores `dev.tc96.mobile` do `app.json`.

## Sessão

O client do Better Auth guarda o cookie da sessão no `expo-secure-store`. O app não manda `Origin`; a api liga o plugin `expo` do Better Auth quando `MOBILE_APP_SCHEME` tem valor, e é ele que aceita esses pedidos.

## O que está provado

- `bun test`: o cookie em cada pedido, as recusas da api, a leitura do env, os erros do formulário.
- `bun run bundle`: o app empacota para Android e iOS.
- Sem prova automática: as telas e a sessão que continua depois de fechar o app. Isso se confere à mão, num aparelho ou emulador.
