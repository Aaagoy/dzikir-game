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
          exclude: ["src/**/*.dom.test.{ts,tsx}"],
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
    ],
  },
});
