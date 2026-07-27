const { spawn } = require('child_process');
const path = require('path');

// Suppress Node internal deprecation and localstorage warnings
process.env.NODE_OPTIONS = (process.env.NODE_OPTIONS || '') + ' --no-warnings';

console.log('\n✨ \x1b[1m\x1b[35mNovelForge AI Workspace\x1b[0m');
console.log('🚀 Launching Backend API & Frontend Client...\n');

const concurrentlyBin = path.join(__dirname, '..', 'node_modules', '.bin', process.platform === 'win32' ? 'concurrently.cmd' : 'concurrently');

const child = spawn(
  concurrentlyBin,
  [
    '--names', 'BACKEND,FRONTEND',
    '--prefix-colors', 'cyan.bold,magenta.bold',
    '--prefix', '[{name}]',
    'npm --silent run dev --workspace=backend',
    'npm --silent run dev --workspace=frontend'
  ],
  {
    stdio: 'inherit',
    env: process.env,
    shell: true,
  }
);

child.on('exit', (code) => {
  process.exit(code || 0);
});
