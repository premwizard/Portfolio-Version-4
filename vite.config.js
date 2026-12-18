import { defineConfig } from 'vite';

// film.js waits for its font with a top-level await, which needs a modern build target.
export default defineConfig({ build: { target: 'es2022' } });
