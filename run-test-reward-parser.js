const { execSync } = require('child_process');

try {
  execSync('npx tsx scripts/test-reward-parser.ts', {
    stdio: 'inherit',
    cwd: __dirname
  });
} catch (error) {
  process.exit(1);
}
