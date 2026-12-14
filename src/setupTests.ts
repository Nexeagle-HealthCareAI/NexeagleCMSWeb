import '@testing-library/jest-dom';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// findBy and waitFor wait up to 4 seconds instead of 1, so a slow CI runner does not fail a screen that is only late.
configure({ asyncUtilTimeout: 4000 });

// Runs a cleanup after each test case (e.g. clearing jsdom)
afterEach(() => {
    cleanup();
});
