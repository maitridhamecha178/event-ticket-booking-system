import { createApp } from './app';
import { env } from './config/env';
import { createDatabase } from './db/database';

const db = createDatabase(env.dbPath);
const app = createApp(db);

app.listen(env.port, () => {
  console.log(`Event Ticket Booking API running on http://localhost:${env.port}`);
});
