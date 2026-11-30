import { defineConfig } from "vitest/config";

// Testes das regras do Firestore. Rodam só dentro do emulador:
//   npm run test:rules
// Precisa do Firebase CLI (npm i -g firebase-tools) e de Java 21 ou mais novo
// no PATH. O projeto "demo-precificar" é local: nada vai para o Firebase real.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rules/**/*.test.ts"],
    testTimeout: 20000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
