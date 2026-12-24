import { createApp } from "./app.js";

const { app, store, config } = createApp();

const server = app.listen(config.port, () => {
  console.log(
    `[runetown-api] Listening on http://0.0.0.0:${config.port} (mode=${config.mode}, rpcConfigured=${config.rpcConfigured})`
  );
});

async function shutdown(signal) {
  console.log(`[runetown-api] Received ${signal}, flushing state and shutting down...`);
  try {
    await store.flush();
  } catch (err) {
    console.error("[runetown-api] Error flushing state during shutdown:", err);
  }
  server.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
