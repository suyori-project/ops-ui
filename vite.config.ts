import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

import { READ_ONLY_OPS_METHODS } from "./src/api/types.ts";

const opsRoute = `^/suyori[.]ops[.]v1[.]OpsService/(${READ_ONLY_OPS_METHODS.join("|")})$`;

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5174,
    proxy: {
      [opsRoute]: {
        target: process.env.SUYORI_OPS_TARGET ?? "http://127.0.0.1:9090",
        changeOrigin: true,
        bypass(request) {
          if (
            request.method !== "POST" ||
            request.headers["connect-protocol-version"] !== "1" ||
            !/^application\/json(;|$)/.test(
              request.headers["content-type"] ?? "",
            )
          )
            return false;
          delete request.headers.cookie;
          delete request.headers.authorization;
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.{ts,tsx}"],
  },
});
