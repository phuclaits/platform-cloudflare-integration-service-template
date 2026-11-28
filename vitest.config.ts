import { defineConfig } from "vitest/config";
import { cloudflareTest } from "@cloudflare/vitest-plugin";

// Test chạy trong workerd (Miniflare) với bindings lấy từ wrangler.jsonc (top-level = local)
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: { bindings: { INTERNAL_API_TOKEN: "test-token" } },
    }),
  ],
  test: { include: ["test/**/*.spec.ts"] },
});
