import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const VITE_API_URL = env.VITE_API_URL?.trim() ||
    (mode === "development" ? "http://localhost:5000/api" : "");
  if (!VITE_API_URL) throw new Error("Set VITE_API_URL to your backend URL ending in /api.");
  const url = new URL(VITE_API_URL);
  if (!/^https?:$/.test(url.protocol) || !/\/api\/?$/.test(url.pathname) ||
      url.search || url.hash || url.username || url.password ||
      (mode === "production" && (url.protocol !== "https:" ||
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))) {
    throw new Error("Set VITE_API_URL to the API endpoint ending in /api. Production requires public HTTPS.");
  }
  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true },
    define: { "import.meta.env.VITE_API_URL": JSON.stringify(VITE_API_URL) },
  };
});
