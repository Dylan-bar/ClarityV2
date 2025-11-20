const { execSync } = require('child_process');

try {
  console.log('Running description backfill script...\n');
  execSync('npx tsx scripts/backfill-descriptions.ts', {
    stdio: 'inherit',
    env: { ...process.env }
  });
} catch (error) {
  console.error('Error running backfill script:', error.message);
  process.exit(1);
}
