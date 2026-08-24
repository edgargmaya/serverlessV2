/** Arranque local para `pnpm run dev`. */
import { startLocal } from './handler.js';

startLocal().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
