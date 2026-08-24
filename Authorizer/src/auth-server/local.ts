/** Arranque local del Auth Server (`pnpm dev`). */
import { startLocal } from './handler.js';

startLocal().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
