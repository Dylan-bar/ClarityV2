#!/usr/bin/env node

/**
 * Runner script for fuzzy search tests
 */

require('dotenv').config();

async function run() {
  const { execSync } = require('child_process');

  console.log('Running fuzzy search tests...\n');

  try {
    execSync('npx tsx scripts/test-fuzzy-search.ts', {
      stdio: 'inherit',
      cwd: __dirname
    });
  } catch (error) {
    console.error('Tests failed');
    process.exit(1);
  }
}

run();
