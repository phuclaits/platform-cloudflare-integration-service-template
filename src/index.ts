import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { parseEvent } from "./contracts/events";
import type { Envelope } from "./contracts/envelope";
import { functions } from "./functions";
import { createLogger } from "./libs/logger";
import { publishInternal } from "./libs/publisher";
import type { CronFunction, Env, EventFunction, HttpFunction } from "./types";
import { AppError, isRetryable } from "./utils/errors";

const httpFns = functions.filter((f): f is HttpFunction => f.type === "http");
const eventFns = functions.filter((f): f is EventFunction => f.type === "event");
const cronFns = functions.filter((f): f is CronFunction => f.type === "cron");

const loggerFor = (env: Env) => createLogger({ service: env.SERVICE, stage: env.STAGE });

// ---------------------------------------------------------------- HTTP (sync)
const app = new Hono<{ Bindings: Env }>();

app.get("/health", c => c.json({ status: "ok", service: c.env.SERVICE, stage: c.env.STAGE }));

// Inbound từ service khác (server-to-server): gửi CloudEvent đã đúng contract vào queue.
app.use("/internal/*", (c, next) =>
  bearerAuth({ token: c.env.INTERNAL_API_TOKEN })(c as never, next)
);
app.post("/internal/events", async c => {
  const event = parseEvent(await c.req.json());
  await publishInternal(c.env, [event]);
  return c.json({ accepted: true, eventId: event.id }, 202);
});

for (const fn of httpFns) {
  app.on(fn.method, fn.path, c => fn.handler(c));
}

app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json({ error: { code: err.code, message: err.message } }, err.status as 400);
  }
  if ("getResponse" in err && typeof err.getResponse === "function") {
    return err.getResponse();
  }
  loggerFor(c.env).error("unhandled http error", { error: String(err) });
  return c.json({ error: { code: "INTERNAL_ERROR", message: "Internal error" } }, 500);
});

// ---------------------------------------------------------------- QUEUE (async)
async function queue(
  batch: MessageBatch<Envelope>,
  env: Env,
  _ctx: ExecutionContext
): Promise<void> {
  const logger = loggerFor(env).child({ queue: batch.queue });

  // DLQ (theo quy ước tên "-dlq-"): log để alert, ack. Mở rộng: lưu R2 + replay.
  if (batch.queue.includes("-dlq")) {
    for (const msg of batch.messages) {
      logger.error("dead-lettered event", { messageId: msg.id, body: msg.body });
      msg.ack();
    }
    return;
  }

  for (const msg of batch.messages) {
    const log = logger.child({ messageId: msg.id, attempts: msg.attempts });
    try {
      const event = parseEvent(msg.body);
      const handlers = eventFns.filter(f => f.eventType === event.type);
      if (handlers.length === 0) {
        log.warn("no handler for event", { type: event.type });
      }

      const ctx = {
        env,
        logger: log.child({ eventId: event.id, correlationId: event.correlationid }),
      };
      for (const fn of handlers) {
        await fn.handler(event, ctx);
      }
      msg.ack();
    } catch (error) {
      if (isRetryable(error)) {
        log.warn("event failed, retrying", { error: String(error) });
        msg.retry({ delaySeconds: Math.min(900, 10 * 2 ** (msg.attempts - 1)) });
      } else {
        log.error("event failed permanently", { error: String(error) });
        msg.ack(); // TODO: lưu R2/alert nếu cần replay
      }
    }
  }
}

// ---------------------------------------------------------------- CRON
async function scheduled(controller: ScheduledController, env: Env): Promise<void> {
  const logger = loggerFor(env).child({ cron: controller.cron });
  for (const fn of cronFns.filter(f => f.cron === controller.cron)) {
    await fn.handler({ env, logger, scheduledTime: controller.scheduledTime });
  }
}

export default {
  fetch: app.fetch,
  queue,
  scheduled,
} satisfies ExportedHandler<Env, Envelope>;
