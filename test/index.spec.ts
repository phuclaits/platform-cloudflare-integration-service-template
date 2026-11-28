import { describe, expect, it, vi } from "vitest";
import { env } from "cloudflare:workers";
import { createExecutionContext, createMessageBatch, getQueueResult } from "cloudflare:test";
import worker from "../src/index";
import { createEvent, EventTypes } from "../src/contracts/events";

describe("helloworld (HTTP → queue)", () => {
  it("accepts request and enqueues a CloudEvent", async () => {
    const send = vi.spyOn(env.EVENTS_QUEUE, "sendBatch");
    const res = await worker.fetch(
      new Request("http://localhost/helloworld", {
        method: "POST",
        body: JSON.stringify({ tenantId: "company-1", externalId: "EXT-1" }),
      }),
      env,
      createExecutionContext()
    );
    expect(res.status).toBe(202);
    const [[messages]] = send.mock.calls as unknown as [[Array<{ body: { type: string } }>]];
    expect(messages[0]!.body.type).toBe(EventTypes.SampleReceived);
  });

  it("rejects /internal/events without token", async () => {
    const res = await worker.fetch(
      new Request("http://localhost/internal/events", { method: "POST", body: "{}" }),
      env,
      createExecutionContext()
    );
    expect(res.status).toBe(401);
  });
});

describe("queue consumer", () => {
  it("acks valid events and invalid (non-retryable) events", async () => {
    const outbound = vi.spyOn(env.OUTBOUND_QUEUE, "sendBatch");
    const valid = createEvent(
      EventTypes.SampleReceived,
      { partner: "sample", externalId: "EXT-1", payload: {} },
      { source: "test", tenantId: "company-1" }
    );
    const batch = createMessageBatch<unknown>("integration-events-local", [
      { id: "m1", timestamp: new Date(), attempts: 1, body: valid },
      { id: "m2", timestamp: new Date(), attempts: 1, body: { foo: "bar" } },
    ]);
    const ctx = createExecutionContext();
    await worker.queue(batch as never, env, ctx);
    const result = await getQueueResult(batch, ctx);
    expect(result.explicitAcks.sort()).toEqual(["m1", "m2"]);
    expect(result.retryMessages).toEqual([]);
    expect(outbound).toHaveBeenCalledTimes(1); // chỉ event hợp lệ sinh outbound
  });
});
