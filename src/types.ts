import type { Context } from "hono";
import type { Envelope } from "./contracts/envelope";
import type { EventType } from "./contracts/events";
import type { Logger } from "./libs/logger";

/** Bindings — giữ đồng bộ với wrangler.jsonc (đối chiếu: `npm run cf-typegen`). */
export interface Env {
  STAGE: string;
  SERVICE: string;
  LOG_LEVEL: string;
  // secrets
  INTERNAL_API_TOKEN: string;
  // bindings
  EVENTS_QUEUE: Queue<Envelope>;
  OUTBOUND_QUEUE: Queue<Envelope>;
}

export type AppContext = Context<{ Bindings: Env }>;

export interface RuntimeContext {
  env: Env;
  logger: Logger;
}

/** 3 loại function: http (sync) / event (queue consumer) / cron (định kỳ). */
export interface HttpFunction {
  type: "http";
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  handler: (c: AppContext) => Response | Promise<Response>;
}

export interface EventFunction {
  type: "event";
  eventType: EventType;
  handler: (event: Envelope, ctx: RuntimeContext) => Promise<void>;
}

export interface CronFunction {
  type: "cron";
  cron: string;
  handler: (ctx: RuntimeContext & { scheduledTime: number }) => Promise<void>;
}

export type FunctionDef = HttpFunction | EventFunction | CronFunction;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cloudflare {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface Env extends AppEnv {}
  }
}
type AppEnv = Env;
