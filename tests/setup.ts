import "@testing-library/jest-dom/vitest";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env")) {
  try {
    loadEnvFile(".env");
  } catch {
    // Environment variables may already be provided by CI.
  }
}
