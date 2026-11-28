# Integration Service Template — Cloudflare Workers (Hybrid)

Template để xây integration service chạy hoàn toàn trên **Cloudflare**: Workers, Queues, Cron Triggers.

**Hybrid** ở đây là một service kết hợp 3 kiểu xử lý:

- **Sync (HTTP)**: nhận webhook/API, validate, đẩy vào queue, trả `202` ngay.
- **Async (Queue)**: xử lý ở background, retry với backoff, lỗi quá giới hạn thì vào DLQ.
- **Scheduled (Cron)**: chạy định kỳ (poll, đối soát). Chỉ bật ở prod.

## Kiến trúc

```
                ┌─────────────────────────── Worker ────────────────────────────┐
 Partner/Client │                                                               │
 ── HTTP ──────►│ functions/helloworld ─┐                                       │
                │                       ▼                                       │
 Service khác   │ POST /internal/events ─► [EVENTS_QUEUE] ─► functions/         │
 ── HTTP ──────►│  (Bearer token)         │    retry       sampleEvent ─────────┼─► [OUTBOUND_QUEUE]
                │                         ▼                                     │   (Worker khác
                │                    [EVENTS_DLQ] ─► log / alert                │    consume)
                │ Cron (prod) ─► functions/sampleCron ─► EVENTS_QUEUE           │
                └───────────────────────────────────────────────────────────────┘
```

Mọi event dùng chung envelope **CloudEvents 1.0**, xem [docs/EVENT_CONTRACTS.md](docs/EVENT_CONTRACTS.md).

## Cấu trúc

```
├── wrangler.jsonc              # vars, queues, crons, env dev/staging/prod
├── src/
│   ├── index.ts                # Entry: fetch (Hono) / queue / scheduled — dispatch theo registry
│   ├── types.ts                # Env bindings + kiểu HttpFunction / EventFunction / CronFunction
│   ├── functions/
│   │   ├── index.ts            # Registry: danh sách function của service
│   │   ├── helloworld/         # [http]  POST /helloworld → EVENTS_QUEUE
│   │   ├── sampleEvent/        # [event] consumer → OUTBOUND_QUEUE
│   │   └── sampleCron/         # [cron]  */15 phút (prod)
│   ├── contracts/
│   │   ├── envelope.ts         # CloudEvents envelope (zod)
│   │   └── events.ts           # Event catalog + createEvent / parseEvent
│   ├── libs/                   # logger, publisher (internal / outbound queue)
│   └── utils/errors.ts         # RetryableError / ValidationError → retry hay bỏ
├── test/index.spec.ts          # Vitest chạy trong workerd (Miniflare)
├── docs/                       # EVENT_CONTRACTS.md, DEPLOYMENT.md
├── .github/workflows/ci.yml    # GitHub Actions: verify → deploy dev/staging/prod
└── .dev.vars.example           # secrets local
```

## Bắt đầu

Yêu cầu: Node ≥ 20.

```bash
npm install
```

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run dev
```

```bash
curl -X POST http://localhost:8787/helloworld -H 'content-type: application/json' -d '{"tenantId":"tenant-1","externalId":"EXT-1"}'
```

Ở local, Queues được giả lập bằng Miniflare, không cần tài khoản Cloudflare.

| Lệnh                                  | Mô tả                     |
| ------------------------------------- | ------------------------- |
| `npm run dev`                         | Chạy local                |
| `npm test`                            | Test (chạy trong workerd) |
| `npm run lint` / `npm run typecheck`  | ESLint + Prettier / tsc   |
| `npm run build`                       | Dry-run bundle ra `dist/` |
| `npm run deploy:<dev\|staging\|prod>` | Deploy                    |

## Tạo integration mới từ template

1. Đổi `name`, `SERVICE` và tên các queue trong `wrangler.jsonc`, đổi `name` trong `package.json`.
2. Khai báo event trong `src/contracts/events.ts` và cập nhật `docs/EVENT_CONTRACTS.md`.
3. Tạo function `src/functions/<name>/index.ts`:

   ```ts
   export const myConsumer: EventFunction = {
     type: "event",
     eventType: EventTypes.MyEvent,
     handler: async (event, { env, logger }) => {
       /* ... */
     },
   };
   ```

4. Đăng ký function trong `src/functions/index.ts`.
5. Phân loại lỗi: lỗi tạm thời throw `RetryableError` để được retry; lỗi dữ liệu throw `ValidationError` để không retry.
6. Thêm test vào `test/`.

## Mở rộng khi cần

| Nhu cầu                                        | Dịch vụ Cloudflare                              |
| ---------------------------------------------- | ----------------------------------------------- |
| Dedupe theo `idempotencykey`                   | KV (best-effort), D1 / Durable Objects (strict) |
| Lưu payload thô, replay DLQ                    | R2                                              |
| Luồng nhiều bước chạy lâu, cần retry từng bước | Workflows                                       |
| Database                                       | D1, hoặc Hyperdrive nối Postgres sẵn có         |
| Cache token OAuth của partner                  | KV                                              |
| Gọi Worker khác đồng bộ                        | Service Bindings                                |

## Deploy

Xem [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
