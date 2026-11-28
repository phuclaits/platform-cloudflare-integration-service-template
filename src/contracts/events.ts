import { z } from "zod";
import { EnvelopeSchema, type Envelope } from "./envelope";
import { ValidationError } from "../utils/errors";

/**
 * EVENT CATALOG — single source of truth cho contract của service.
 * Thêm event mới: khai báo schema `data` + thêm vào EventSchemas + cập nhật docs/EVENT_CONTRACTS.md.
 */
export const EventTypes = {
  /** Mẫu: dữ liệu từ partner đã nhận (inbound → internal queue) */
  SampleReceived: "integration.sample.record.received.v1",
  /** Mẫu: kết quả xử lý (outbound → OUTBOUND_QUEUE) */
  SampleProcessed: "integration.sample.record.processed.v1",
} as const;

export const EventSchemas = {
  [EventTypes.SampleReceived]: z.object({
    partner: z.string(),
    externalId: z.string(),
    payload: z.record(z.string(), z.unknown()),
  }),
  [EventTypes.SampleProcessed]: z.object({
    externalId: z.string(),
    status: z.enum(["success", "failed"]),
  }),
} as const;

export type EventType = keyof typeof EventSchemas;
export type EventData<T extends EventType> = z.infer<(typeof EventSchemas)[T]>;

interface EventMeta {
  source: string;
  tenantId: string;
  subject?: string;
  correlationId?: string;
  causationId?: string;
  idempotencyKey?: string;
}

export const createEvent = <T extends EventType>(
  type: T,
  data: EventData<T>,
  meta: EventMeta
): Envelope<EventData<T>> => {
  const parsed = EventSchemas[type].safeParse(data);
  if (!parsed.success) {
    throw new ValidationError(`Invalid data for ${type}`, parsed.error.issues);
  }
  const id = crypto.randomUUID();
  return {
    specversion: "1.0",
    id,
    type,
    source: meta.source,
    subject: meta.subject,
    time: new Date().toISOString(),
    datacontenttype: "application/json",
    tenantid: meta.tenantId,
    correlationid: meta.correlationId ?? id,
    causationid: meta.causationId,
    idempotencykey: meta.idempotencyKey ?? id,
    data: parsed.data as EventData<T>,
  };
};

/** Validate envelope + data theo catalog. Lỗi → ValidationError (không retry). */
export const parseEvent = (input: unknown): Envelope => {
  const base = EnvelopeSchema.safeParse(input);
  if (!base.success) {
    throw new ValidationError("Invalid envelope", base.error.issues);
  }
  const schema = EventSchemas[base.data.type as EventType];
  if (!schema) {
    throw new ValidationError(`Unknown event type: ${base.data.type}`);
  }
  const data = schema.safeParse(base.data.data);
  if (!data.success) {
    throw new ValidationError(`Invalid data for ${base.data.type}`, data.error.issues);
  }
  return { ...base.data, data: data.data };
};
