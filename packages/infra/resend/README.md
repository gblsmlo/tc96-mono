# @tc96/resend

Cliente do Resend sobre `fetch`, sem o SDK: um `POST {baseUrl}/emails` por mensagem. Não conhece tabela, domínio nem auth.

- `createResendClient(config)` recebe `{ apiKey, baseUrl?, fetch? }` por argumento, não lê variável de ambiente e lança `ResendConfigurationError(['apiKey'])` sem a chave. `createOptionalResendClient` devolve `null` no lugar do erro. Quem traduz `RESEND_API_KEY` e `RESEND_BASE_URL` para esses campos é o composition root da app que o usa.
- `baseUrl` padrão é `https://api.resend.com`; troque-o para apontar a um Resend falso.
- `send({ from, to, subject, html, text })` manda `Authorization: Bearer <apiKey>` e o corpo `{ from, to: [to], subject, html, text }`, com timeout de 10 s, e devolve `{ id }`. Não há retry: repetir um envio entregaria a mensagem duas vezes.
- Resposta 4xx ou 5xx vira `ResendError { status, code }`: `code` é o `name` do corpo, senão `http_<status>`; a mensagem é o `message` do corpo, senão `Resend answered <status>`. Falha de rede ou timeout vira `ResendError { status: 0, code: 'network_error' }` com o erro original em `cause`. Nenhum erro carrega o html nem o endereço.
- O teste roda contra um `fetch` falso; nenhum teste chama o Resend de verdade.
