import { createEvent, EventTypes } from "../../contracts/events";
import { publishInternal } from "../../libs/publisher";
import type { HttpFunction } from "../../types";

/**
 * [HTTP] Nhận dữ liệu (webhook partner / API) → validate → đẩy vào queue → 202.
 * Không xử lý nặng trong request: phần xử lý nằm ở function `sampleEvent`.
 */
export const helloworld: HttpFunction = {
  type: "http",
  method: "POST",
  path: "/helloworld",
  handler: async c => {
    const body = await c.req.json<{
      tenantId: string;
      externalId: string;
      payload?: Record<string, unknown>;
    }>();

    // TODO: xác thực chữ ký webhook / token của partner tại đây
    const event = createEvent(
      EventTypes.SampleReceived,
      { partner: "sample", externalId: body.externalId, payload: body.payload ?? {} },
      {
        source: c.env.SERVICE,
        tenantId: body.tenantId,
        subject: body.externalId,
        idempotencyKey: `sample:${body.externalId}`,
      }
    );
    await publishInternal(c.env, [event]);
    return c.json({ accepted: true, eventId: event.id }, 202);
  },
};
