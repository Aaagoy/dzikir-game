import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const shared = {
  plugins: [react()],
  resolve: { tsconfigPaths: true },
};

export default defineConfig({
  test: {
    globals: true,
    projects: [
      {
        ...shared,
        test: {
          name: "unit",
          globals: true,
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
          exclude: ["src/**/*.dom.test.{ts,tsx}", "**/*.emu.test.ts"],
        },
      },
      {
        ...shared,
        test: {
          name: "dom",
          globals: true,
          environment: "jsdom",
          include: ["src/**/*.dom.test.{ts,tsx}"],
        },
      },
      {
        ...shared,
        resolve: {
          ...shared.resolve,
          alias: { "server-only": fileURLToPath(new URL("./tests/empty-module.ts", import.meta.url)) },
        },
        test: {
          name: "emu",
          globals: true,
          environment: "node",
          include: ["tests/**/*.emu.test.ts", "src/**/*.emu.test.ts"],
          fileParallelism: false,
        },
      },
    ],
  },
});
