# @tc96/desktop

O app de computador, em Tauri 2, para Windows, macOS e Linux: uma janela com o admin publicado. É opcional: um projeto sem app de computador apaga esta pasta.

## O que a máquina precisa

Rust (pelo `rustup`) e, no Fedora:

```sh
sudo dnf install webkit2gtk4.1-devel openssl-devel libappindicator-gtk3-devel librsvg2-devel libxdo-devel
```

A primeira compilação leva cerca de três minutos; as seguintes, segundos.

## Os endereços

Os dois são lidos quando o app é compilado e ficam gravados nele. Quem instala não consegue mudar.

| Variável | Valor | Em desenvolvimento, sem valor |
| --- | --- | --- |
| `DESKTOP_ADMIN_URL` | o endereço do admin, que a janela abre | `http://localhost:4000` |
| `DESKTOP_WEB_URL` | o endereço do site, onde fica o login | `http://localhost:3000` |

```sh
DESKTOP_ADMIN_URL=https://admin.exemplo.com DESKTOP_WEB_URL=https://exemplo.com bun run --filter '@tc96/desktop' bundle
```

Uma versão de entrega não compila sem os dois, nem com `http`.

## Sessão

A janela guarda o cookie como um navegador: o login acontece no site e a sessão continua depois de fechar o app. Não há plugin de autenticação.

## O ícone

`src-tauri/icons/` tem um ícone provisório. Num projeto novo: `bunx tauri icon logo.svg --output src-tauri/icons`, na pasta do app.

## O que está provado

- `rust:test`: os endereços, o destino de cada link e a ausência de permissões.
- À mão, em 2026-12-23, no Linux, com sites de teste no lugar do admin e da web: o aviso sem conexão e o "Tentar de novo", o login que volta para o admin, a sessão depois de fechar e abrir, a recusa das chamadas ao sistema e os links que abrem no navegador.
- Falta: o admin de verdade na janela, e Windows e macOS.
