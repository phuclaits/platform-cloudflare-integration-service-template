# Event Contracts

Mọi event (`EVENTS_QUEUE`, `OUTBOUND_QUEUE`, `POST /internal/events`) dùng chung **một envelope CloudEvents 1.0** (JSON, structured mode). Code nguồn: [src/contracts/envelope.ts](../src/contracts/envelope.ts), catalog: [src/contracts/events.ts](../src/contracts/events.ts).

## Envelope

| Field             | Bắt buộc | Mô tả                                                        |
| ----------------- | -------- | ------------------------------------------------------------ |
| `specversion`     | ✔        | Luôn `"1.0"`                                                 |
| `id`              | ✔        | UUID, duy nhất cho mỗi event                                 |
| `type`            | ✔        | `integration.<domain>.<entity>.<action>.v<major>`            |
| `source`          | ✔        | Service phát event (vd `integration-service`)                |
| `subject`         |          | Id thực thể chính (vd externalId)                            |
| `time`            | ✔        | ISO-8601 có timezone                                         |
| `datacontenttype` | ✔        | `application/json`                                           |
| `tenantid`        | ✔        | Id khách hàng / tổ chức sở hữu dữ liệu                       |
| `correlationid`   | ✔        | Id xuyên suốt một luồng (mặc định = `id` của event đầu tiên) |
| `causationid`     |          | `id` của event cha sinh ra event này                         |
| `idempotencykey`  | ✔        | Khoá dedupe cho consumer (vd `sample:<externalId>`)          |
| `data`            | ✔        | Payload theo schema của `type`                               |

```json
{
  "specversion": "1.0",
  "id": "7d0c3c2e-6c1f-4a52-9f0e-0d5f5e3e1a11",
  "type": "integration.sample.record.received.v1",
  "source": "integration-service",
  "subject": "EXT-1",
  "time": "2026-11-28T08:00:00.000Z",
  "datacontenttype": "application/json",
  "tenantid": "tenant-1",
  "correlationid": "7d0c3c2e-6c1f-4a52-9f0e-0d5f5e3e1a11",
  "idempotencykey": "sample:EXT-1",
  "data": { "partner": "sample", "externalId": "EXT-1", "payload": {} }
}
```

## Catalog

| Type                                     | Queue            | Producer → Consumer                              | `data`                                          |
| ---------------------------------------- | ---------------- | ------------------------------------------------ | ----------------------------------------------- |
| `integration.sample.record.received.v1`  | `EVENTS_QUEUE`   | `helloworld`, `/internal/events` → `sampleEvent` | `{ partner, externalId, payload }`              |
| `integration.sample.record.processed.v1` | `OUTBOUND_QUEUE` | `sampleEvent` → Worker khác                      | `{ externalId, status: "success" \| "failed" }` |

## Quy tắc

1. **Versioning**: thêm field optional thì giữ version. Đổi tên/xoá field hoặc đổi nghĩa thì tạo `.v2`, phát song song với `.v1` cho tới khi consumer cũ chuyển xong.
2. **At-least-once**: Cloudflare Queues có thể giao trùng, nên consumer phải idempotent theo `idempotencykey`.
3. **Thứ tự không đảm bảo**: so sánh timestamp nghiệp vụ (vd `updatedAt`) trước khi ghi đè.
4. **Kích thước**: message Queues tối đa 128 KB. Payload lớn hơn thì lưu R2 rồi gửi tham chiếu. Không đặt token/mật khẩu trong `data`.

## Thêm event mới

1. Thêm hằng số vào `EventTypes` và schema zod vào `EventSchemas` ([src/contracts/events.ts](../src/contracts/events.ts)).
2. Cập nhật bảng Catalog ở trên.
3. Tạo consumer: function `type: "event"` với `eventType` tương ứng.
