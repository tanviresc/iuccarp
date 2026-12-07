import { getRuntimeApp } from '../apps/api/dist/runtime-app.js';

export default function handler(req, res) {
  const app = getRuntimeApp();
  return app(req, res);
}
