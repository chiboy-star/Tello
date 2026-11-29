import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

// Safety guard: prevent accidental runs against remote/production Supabase without explicit override
if (process.env.E2E_ALLOW_REMOTE !== "1") {
  throw new Error(
    "E2E suite safety guard: Refusing to run tests against remote Supabase project without E2E_ALLOW_REMOTE=1. " +
    "Set E2E_ALLOW_REMOTE=1 or point NEXT_PUBLIC_SUPABASE_URL to a separate isolated test project."
  );
}

// Enforce ipv4first globally so Node fetch never times out on Cloudflare/Supabase on Windows
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ""} --dns-result-order=ipv4first`.trim();

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000",
    trace: "on-first-retry",
    launchOptions: {
      args: ["--host-resolver-rules=MAP gksaxxvxzzpgamnwsczl.supabase.co 172.64.149.246"],
    },
  },
  projects: [
    {
      name: "Mobile",
      use: {
        viewport: { width: 375, height: 812 },
        isMobile: true,
      },
    },
    {
      name: "Desktop",
      use: {
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: "node --dns-result-order=ipv4first ./node_modules/next/dist/bin/next start",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
    env: {
      AI_PROVIDER: "mock",
      AI_DAILY_LIMIT_PER_USER: "10000",
    },
  },
});
