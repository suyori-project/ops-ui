import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      "/suyori.ops.v1.OpsService/": {
        target: process.env.SUYORI_OPS_TARGET ?? "http://127.0.0.1:9090",
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.ts"],
  },
});
