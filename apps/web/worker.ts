// Wrapper deploy: `@opennextjs/cloudflare` hanya mengexport `fetch`.
// File `.open-next/worker.js` digenerate saat build OpenNext.
import { default as handler } from "./.open-next/worker.js";

// ponytail: cron memakai route HTTP yang sudah ada (fail-closed CRON_SECRET)
// agar logika tidak diduplikasi. Upgrade: panggil checkAndAutoCompleteOrders
// langsung bila route HTTP menjadi bottleneck.
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

interface CronEnv {
  CRON_SECRET?: string;
  [key: string]: unknown;
}

type ScheduledController = { cron: string; scheduledTime: number };
type ExecutionContextLike = { waitUntil(promise: Promise<unknown>): void };

const worker = {
  fetch: handler.fetch,

  async scheduled(controller: ScheduledController, env: CronEnv, ctx: ExecutionContextLike) {
    const secret = env.CRON_SECRET;
    if (!secret) {
      console.error("CRON_SECRET tidak terdaftar di Worker; cron dilewati.");
      return;
    }

    const run = async () => {
      const res = await handler.fetch(
        new Request("https://penjaga-hati.internal/api/cron/auto-complete", {
          headers: { Authorization: `Bearer ${secret}` },
        }),
        env,
        ctx,
      );
      console.log(`cron ${controller.cron} -> HTTP ${res.status}`);
    };

    ctx.waitUntil(run().catch((err) => console.error(`cron ${controller.cron} gagal:`, err)));
  },
};

export default worker;
