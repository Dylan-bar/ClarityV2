#!/usr/bin/env node

const { spawn } = require('child_process');
const { config } = require('dotenv');

// Load environment variables
config();

console.log('Starting retry for missing cards...\n');

const child = spawn('npx', ['tsx', 'scripts/retry-missing-cards.ts'], {
  stdio: 'inherit',
  env: { ...process.env }
});

child.on('close', (code) => {
  console.log(`\nProcess exited with code ${code}`);
  process.exit(code);
});
