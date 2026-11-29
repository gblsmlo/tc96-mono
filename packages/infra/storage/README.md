# @tc96/storage

Cliente do Cloudflare R2 sobre `Bun.S3Client`. Não conhece tabela nem domínio.

- `createStorageClient(config)` recebe `{ accountId, accessKeyId, secretAccessKey, bucket }` por argumento, não lê `process.env` e nomeia os campos que faltam (`StorageConfigurationError`). `createOptionalStorageClient` devolve `null` no lugar do erro. Quem traduz `CLOUDFLARE_*` para esses campos é o composition root da app que o usa.
- `presignUploadUrl` e `presignDownloadUrl` assinam localmente, sem rede: padrão 300s, teto 3600s. Só `putObject` e `deleteObject` chegam ao R2.
- Toda chave é `usr/<userId>/...` (`userObjectKey`); segmento fora de `^[a-zA-Z0-9][a-zA-Z0-9._-]*$` falha antes de assinar.
