/**
 * Configurazione della suite di test.
 *
 * Separata da vite.config.ts perché Vitest 2 vendorizza la propria copia di
 * Vite: mantenere i due file distinti evita il conflitto fra le definizioni di
 * tipo delle due installazioni durante la build di produzione.
 *
 * I test coprono motore matematico, dataset e store: sono tutti moduli .ts puri
 * e non richiedono il plugin React né un ambiente DOM.
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
