import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const FRONTEND_ROOT = path.resolve(__dirname, "../..");
export const REPO_ROOT = path.resolve(FRONTEND_ROOT, "..");

export const DEMO_CONFIG = {
  baseUrl: process.env.DEMO_BASE_URL || "http://localhost:5173",
  apiUrlPattern: /\/api\/v1\//,
  viewport: { width: 1920, height: 1080 },
  authStatePath: path.join(FRONTEND_ROOT, "playwright", ".auth", "demo.json"),
  rawVideoDir: path.join(REPO_ROOT, "artifacts", "product-demo", "raw"),
  finalVideoDir: path.join(REPO_ROOT, "artifacts", "product-demo", "final"),
  screenshotsDir: path.join(REPO_ROOT, "artifacts", "product-demo", "screenshots"),
  publicVideoPath: path.join(FRONTEND_ROOT, "public", "videos", "finp-product-walkthrough.mp4"),
  publicPosterPath: path.join(FRONTEND_ROOT, "public", "images", "finp-product-walkthrough-poster.webp"),
  blockedMethods: new Set(["POST", "PUT", "PATCH", "DELETE"]),
};
