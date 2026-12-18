import 'fake-indexeddb/auto';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/preact';

// Preact plant Effekte per requestAnimationFrame + 35-ms-Timeout. Nach dem Unmount kurz warten,
// damit diese Timer nicht erst nach dem Abbau der jsdom-Umgebung feuern.
afterEach(async () => {
  cleanup();
  await new Promise((r) => setTimeout(r, 50));
});
