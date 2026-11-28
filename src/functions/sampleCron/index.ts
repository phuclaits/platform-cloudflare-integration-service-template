import type { CronFunction } from "../../types";

/**
 * [CRON] Chạy định kỳ (chỉ bật ở prod — xem triggers.crons trong wrangler.jsonc).
 * Pattern khuyến nghị: cron chỉ "fan-out" event vào queue, không xử lý nặng tại đây.
 */
export const sampleCron: CronFunction = {
  type: "cron",
  cron: "*/15 * * * *",
  handler: async ({ logger, scheduledTime }) => {
    // TODO: poll partner / đối soát, rồi publishInternal(env, events)
    logger.info("sample cron tick", { scheduledTime: new Date(scheduledTime).toISOString() });
  },
};
