# Deployment

## Môi trường

| Env     | Worker                        | Branch / trigger | Cron           |
| ------- | ----------------------------- | ---------------- | -------------- |
| local   | `wrangler dev`                | —                | tắt            |
| dev     | `integration-service-dev`     | `develop`        | tắt            |
| staging | `integration-service-staging` | `master`         | tắt            |
| prod    | `integration-service-prod`    | tag `v*`         | `*/15 * * * *` |

## 1. Tạo Queues (1 lần cho mỗi env)

Worker và cron được tạo khi deploy, còn Queue thì phải tạo trước:

```bash
npx wrangler login
```

```bash
for s in dev staging prod; do for q in events events-dlq outbound; do npx wrangler queues create integration-$q-$s; done; done
```

## 2. Deploy tự động bằng GitHub Actions (khuyến nghị)

Workflow: [.github/workflows/ci.yml](../.github/workflows/ci.yml).

| Sự kiện                     | Job                                     |
| --------------------------- | --------------------------------------- |
| Pull request                | `verify` (lint, typecheck, test, build) |
| Push `develop`              | `verify` → deploy **dev**               |
| Push `master`               | `verify` → deploy **staging**           |
| Push tag `v*` (vd `v1.0.0`) | `verify` → deploy **prod**              |

### Cấu hình trên GitHub (1 lần)

**a. Repository secrets** — Settings → Secrets and variables → Actions → New repository secret:

| Secret                  | Lấy ở đâu                                                                                       |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Cloudflare Dashboard → My Profile → API Tokens → Create Token → mẫu **Edit Cloudflare Workers** |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare Dashboard → Workers & Pages (cột bên phải)                                           |

**b. Environments** — Settings → Environments → tạo `dev`, `staging`, `prod`. Trong mỗi env, thêm secret `INTERNAL_API_TOKEN` (mỗi env một giá trị riêng, sinh bằng `openssl rand -hex 32`). Workflow sẽ tự đẩy secret này lên Worker mỗi lần deploy, không cần `wrangler secret put` bằng tay.

**c. Bảo vệ prod** — trong Environment `prod`, bật **Required reviewers**. Khi đó deploy prod sẽ chờ người được chỉ định approve.

### Release prod

```bash
git tag v1.0.0
```

```bash
git push origin v1.0.0
```

## 3. Deploy thủ công từ máy (khi cần)

```bash
npm run deploy:dev
```

```bash
npx wrangler secret put INTERNAL_API_TOKEN --env dev
```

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
