#!/usr/bin/env node
const { spawn } = require('child_process');
const { config } = require('dotenv');

config();

const child = spawn('npx', ['tsx', 'scripts/manual-add-cards.ts'], {
  stdio: 'inherit',
  env: { ...process.env }
});

child.on('close', (code) => {
  process.exit(code);
});
