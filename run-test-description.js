const { execSync } = require('child_process');

try {
  console.log('Running description generation test...\n');
  execSync('npx tsx scripts/test-description-generation.ts', {
    stdio: 'inherit',
    env: { ...process.env }
  });
} catch (error) {
  console.error('Error running test:', error.message);
  process.exit(1);
}
