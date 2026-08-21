import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // Il renderer PDF è caricato dinamicamente e resta in un chunk separato.
    chunkSizeWarningLimit: 1200,
  },
});
