require('dotenv').config();
const { execSync } = require('child_process');

console.log('Starting description regeneration for all cards...\n');

try {
  execSync('npx tsx scripts/regenerate-all-descriptions.ts', {
    stdio: 'inherit',
    env: process.env
  });
} catch (error) {
  console.error('Script execution failed:', error.message);
  process.exit(1);
}
