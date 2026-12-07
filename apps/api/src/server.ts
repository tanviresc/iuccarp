import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

import { createRuntimeApp } from './runtime-app.js';

const { app, env } = createRuntimeApp(process.env);

app.listen(env.API_PORT, () => {
  console.log(`[api] IUCCARP API listening on http://localhost:${env.API_PORT}`);
});
