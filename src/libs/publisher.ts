import type { Envelope } from "../contracts/envelope";
import type { Env } from "../types";

const toMessages = (events: Envelope[]) =>
  events.map(body => ({ body, contentType: "json" as const }));

/** Internal: đẩy event vào queue của chính service (async + retry + DLQ). */
export const publishInternal = (env: Env, events: Envelope[]) =>
  env.EVENTS_QUEUE.sendBatch(toMessages(events));

/**
 * Outbound: phát event kết quả ra OUTBOUND_QUEUE.
 * Worker/service khác khai báo consumer cho queue này để nhận.
 */
export const publishOutbound = (env: Env, events: Envelope[]) =>
  env.OUTBOUND_QUEUE.sendBatch(toMessages(events));
