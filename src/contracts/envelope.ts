import { z } from "zod";

/**
 * Event envelope chuẩn CloudEvents 1.0 + extension attributes (lowercase theo spec).
 *
 * type: integration.<domain>.<entity>.<action>.v<major>
 *   - Thêm field optional     → giữ version
 *   - Đổi/xoá field, đổi nghĩa → tạo .v<major+1>, chạy song song bản cũ
 */
export const EnvelopeSchema = z.object({
  specversion: z.literal("1.0"),
  id: z.string().min(1),
  type: z.string().regex(/^integration(\.[a-z0-9_]+)+\.v\d+$/),
  source: z.string().min(1),
  subject: z.string().optional(),
  time: z.iso.datetime({ offset: true }),
  datacontenttype: z.literal("application/json"),
  tenantid: z.string().min(1), // id khách hàng / tổ chức sở hữu dữ liệu
  correlationid: z.string().min(1), // xuyên suốt 1 luồng nghiệp vụ
  causationid: z.string().optional(), // id event cha
  idempotencykey: z.string().min(1), // consumer dùng để dedupe
  data: z.unknown(),
});

export type Envelope<T = unknown> = Omit<z.infer<typeof EnvelopeSchema>, "data"> & { data: T };
