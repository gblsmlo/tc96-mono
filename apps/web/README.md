# @tc96/web

Site público, em Astro. Roda em :3000.

```bash
bun run dev
```

## Env

`src/env.ts` é o único arquivo de `src/**` que lê `import.meta.env.PUBLIC_*` (o `test/env-boundary.test.ts` falha para qualquer outro). Ele valida as duas variáveis com `createEnv(authClientEnv, …)` (`@tc96/env` e `@tc96/auth-schemas/env`) e exporta `env`; o resto do código importa `env`.

| Variável | O que é |
| --- | --- |
| `PUBLIC_API_URL` | A origem do api, que o cliente do Better Auth chama direto do navegador, com o cookie de sessão. |
| `PUBLIC_ADMIN_URL` | A origem do admin, para onde o login e o cadastro mandam o usuário. |

As duas precisam ser URLs `http:` ou `https:`. O Vite troca cada `import.meta.env.PUBLIC_*` pelo valor no build, e os islands (`client:load`) também são renderizados no build. Por isso uma variável ausente ou inválida derruba o `astro build` com o nome dela, em vez de publicar uma página que manda para `/undefined`:

```text
$ PUBLIC_ADMIN_URL= bun run build:web
[ERROR] [build] Caught error rendering /sign-in: Error: Invalid environment: PUBLIC_ADMIN_URL
✖ Invalid URL
  → at PUBLIC_ADMIN_URL
```

Em desenvolvimento os valores vêm de `apps/web/.env` (copie do `.env.example`); nos testes, de `apps/web/.env.test`, com URLs fixas.

## Páginas de auth

`/sign-in` e `/sign-up` (`src/features/auth`) montam os formulários de `@tc96/auth-forms` e:

1. **Seguem o `?redirect=` com segurança.** O admin manda o visitante sem sessão para `/sign-in?redirect=<URL absoluta do admin>`. `useAuthRedirect` passa esse valor por `safeRedirect` de `@tc96/auth-actions`, a mesma regra que o admin usa no `returnTo`: só vale uma URL na origem de `PUBLIC_ADMIN_URL` (ou um caminho que começa com `/`), cujo `pathname`, decodificado até parar de mudar (no máximo 4 vezes), não comece com `//` nem tenha `\`. `//evil.example`, `https://evil.example`, `/\evil.example`, `/..//evil`, `/%2e%2e%2f%2fevil`, `/%252F%252Fevil`, `javascript:` e `data:` caem na home do admin. O destino aceito vai para o link da outra página (`/sign-up?redirect=…`), para não se perder no caminho.
2. **Mandam embora quem já está logado.** `useRedirectSignedIn(authClient, target)` de `@tc96/auth-hooks` devolve `true` enquanto a sessão é desconhecida ou enquanto um visitante logado está sendo enviado para `target`; nesse tempo a página mostra `Verificando sua sessão…` (`role="status"`) no lugar do formulário.
3. **Voltam para o destino depois do login** (`onSuccess={() => redirectTo(target)}`), sem o toast de sucesso (`notifySuccess={false}`), porque a navegação descarrega a página antes de ele aparecer.

### Build e hidratação

O site é estático: o HTML de `/sign-in` sai do build, onde não há `window` nem sessão. Ali o `useSession` do Better Auth devolve o estado inicial (`isPending: true`), então o HTML traz só o status, nunca o formulário. Na hidratação, o React usa o mesmo snapshot inicial (`getServerSnapshot` do `useSyncExternalStore`), e o primeiro render no navegador bate com o HTML. Só depois a sessão chega: com sessão, o status fica até o redirect; sem sessão, o formulário aparece. O formulário nunca pisca para quem está logado.

Pelo mesmo motivo, o `useAuthRedirect` separa o que é renderizado do que não é: `target` é lido do navegador a cada render (no build, a home do admin), porque só vai para um efeito e para o `onSuccess`; o `carry` (o `?redirect=` do link do rodapé) é renderizado, então começa vazio, como no build, e é preenchido num efeito depois da hidratação.

## Testes

```bash
bun test
```

O `bunfig.toml` da web carrega os preloads `@tc96/test-kit/happy-dom` e `@tc96/test-kit/testing-library` (StrictMode). O `test/auth-pages.test.tsx` renderiza as duas páginas com um cliente de sessão falso (`mock.module` em `lib/auth-client`) e cobre sessão pendente, logado, deslogado, `?redirect=` válido e `?redirect=//evil.example`. O redirect do `useRedirectSignedIn` espera uma task, então o teste espera um `setTimeout(…, 0)` antes de contar as chamadas. Os testes não escrevem classes do Tailwind por extenso: o Tailwind da web também varre `apps/web/test`.
