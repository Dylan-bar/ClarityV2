const { execSync } = require('child_process');
const path = require('path');

const scriptPath = path.join(__dirname, 'scripts', 'fix-citi-custom-cash.ts');

console.log('Running fix-citi-custom-cash script...');

try {
  execSync(`npx tsx "${scriptPath}"`, {
    stdio: 'inherit',
    cwd: __dirname
  });
} catch (error) {
  console.error('Script failed:', error.message);
  process.exit(1);
}
