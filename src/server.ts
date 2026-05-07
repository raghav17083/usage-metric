import { createApp } from "./app";
import { config } from "./config";
import { pool } from "./db/pool";
import { startProvisioningScheduler } from "./scheduler/provisioningScheduler";

const app = createApp();
const scheduler = startProvisioningScheduler();

const server = app.listen(config.port, () => {
  console.log(`API listening on port ${config.port}`);
});

async function shutdown() {
  scheduler.stop();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
