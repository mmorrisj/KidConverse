import { defineConfig, devices } from "@playwright/test";

// Browser smoke tests. They run the real app with in-memory storage (no
// DATABASE_URL) and a placeholder OpenAI key; the one test that needs a tutor
// reply fakes that single request, so no test costs an API call.
const PORT = 5099;

export default defineConfig({
  testDir: "e2e",
  // The in-memory server is shared, so tests run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 800 }, hasTouch: true } },
  ],
  webServer: {
    command: "npm run dev",
    url: `http://localhost:${PORT}/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      PORT: String(PORT),
      DATABASE_URL: "",
      OPENAI_API_KEY: "test-key",
      PARENT_PIN: "4821",
      GMAIL_USER: "",
      GMAIL_PASSWORD: "",
      UPLOAD_DIR: "test-results/uploads",
    },
  },
});
