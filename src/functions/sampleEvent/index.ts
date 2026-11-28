import { createEvent, EventTypes, type EventData } from "../../contracts/events";
import { publishOutbound } from "../../libs/publisher";
import type { EventFunction } from "../../types";

/**
 * [QUEUE] Consumer cho event `sample.record.received.v1`.
 * Throw RetryableError → retry; ValidationError → không retry (ack + log).
 * Hết max_retries → Cloudflare tự chuyển message sang DLQ.
 */
export const sampleEvent: EventFunction = {
  type: "event",
  eventType: EventTypes.SampleReceived,
  handler: async (event, { env, logger }) => {
    const data = event.data as EventData<typeof EventTypes.SampleReceived>;

    // TODO: business logic — map dữ liệu, gọi API partner, ghi DB...
    logger.info("processing sample record", { externalId: data.externalId });

    const result = createEvent(
      EventTypes.SampleProcessed,
      { externalId: data.externalId, status: "success" },
      {
        source: env.SERVICE,
        tenantId: event.tenantid,
        correlationId: event.correlationid,
        causationId: event.id,
      }
    );
    await publishOutbound(env, [result]);
  },
};
