import { defineConfig, devices } from "@playwright/test";

// Testes de tela (npm run test:e2e). Sobem o app em modo de desenvolvimento
// numa porta própria e bloqueiam o Firestore: o app usa só o aparelho.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5199", trace: "retain-on-failure" },
  webServer: {
    command: "npx vite --port 5199 --strictPort",
    url: "http://localhost:5199",
    reuseExistingServer: true,
    timeout: 60_000,
  },
  projects: [
    { name: "computador", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "celular", use: { ...devices["Desktop Chrome"], viewport: { width: 320, height: 700 }, hasTouch: true } },
  ],
});
