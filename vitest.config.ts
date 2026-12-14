import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: './src/setupTests.ts',
        css: true,
        // The CI runner is about twice as slow as a laptop: the longer screen tests took over 5 seconds there.
        testTimeout: 20000,
        // On GitHub a different screen test runs late each time (Studio, Docs, then WhatsApp setup), while all pass on a laptop
        // and under load. Retry twice there: a test that is really broken still fails all three times.
        retry: process.env.CI ? 2 : 0,
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
        },
    },
});
