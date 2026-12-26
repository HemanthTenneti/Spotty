import { defineConfig } from 'vite';

// "share" is the publishable copy of the data. "public" is the full one and stays on this computer.
// Every build uses the shared copy, so the full one cannot end up online.
export default defineConfig(({ command, mode }) => ({ publicDir: command === 'build' || mode === 'share' ? 'share' : 'public' }));
