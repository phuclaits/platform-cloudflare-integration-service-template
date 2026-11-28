# Deployment

## Môi trường

| Env     | Worker                        | Branch / trigger | Cron           |
| ------- | ----------------------------- | ---------------- | -------------- |
| local   | `wrangler dev`                | —                | tắt            |
| dev     | `integration-service-dev`     | `develop`        | tắt            |
| staging | `integration-service-staging` | `main`           | tắt            |
| prod    | `integration-service-prod`    | git tag (manual) | `*/15 * * * *` |

## 1. Tạo Queues (1 lần cho mỗi env)

Worker và cron được tạo khi deploy, còn Queue thì phải tạo trước:

```bash
npx wrangler login
```

```bash
for s in dev staging prod; do for q in events events-dlq outbound; do npx wrangler queues create integration-$q-$s; done; done
```

## 2. Secrets

```bash
npx wrangler secret put INTERNAL_API_TOKEN --env prod
```

Lặp lại cho `--env dev` và `--env staging`.

## 3. Deploy

```bash
npm run deploy:dev
```

CI/CD ([.gitlab-ci.yml](../.gitlab-ci.yml)): `verify` (lint, typecheck, test, build) → `deploy:<env>`. Cần 2 biến CI:

- `CLOUDFLARE_API_TOKEN` (quyền Workers Scripts:Edit, Queues:Edit)
- `CLOUDFLARE_ACCOUNT_ID`

## 4. Nhận outbound event ở service khác

Worker khác khai báo consumer cho `integration-outbound-<env>` trong `wrangler.jsonc` của nó:

```jsonc
"queues": { "consumers": [{ "queue": "integration-outbound-prod" }] }
```

## 5. Vận hành

- Log realtime:

```bash
npx wrangler tail --env prod --format pretty
```

- Rollback về version trước:

```bash
npx wrangler rollback --env prod
```

- Message lỗi quá `max_retries` sẽ vào DLQ `integration-events-dlq-<env>` và được log mức `error` (`dead-lettered event`). Có thể đặt alert trên Workers Logs dựa vào log này.
