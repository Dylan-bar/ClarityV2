const { spawn } = require('child_process');
const { readFileSync } = require('fs');
const { resolve } = require('path');

const envPath = resolve(__dirname, '.env');
const envContent = readFileSync(envPath, 'utf8');
const envVars = {};

envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    if (key && valueParts.length > 0) {
      envVars[key.trim()] = valueParts.join('=').trim();
    }
  }
});

const issuer = process.argv[2];
const maxCards = process.argv[3] || '500';

if (!issuer) {
  console.log('Usage: node run-populate-by-names.js <issuer> [maxCards]');
  console.log('Example: node run-populate-by-names.js "American Express" 50');
  console.log('\nAvailable issuers:');
  console.log('  - American Express');
  console.log('  - Chase');
  console.log('  - Capital One');
  console.log('  - Citi');
  console.log('  - Bank of America');
  console.log('  - Wells Fargo');
  console.log('  - And more...');
  process.exit(1);
}

console.log(`Starting population for: ${issuer}`);
console.log(`Max cards: ${maxCards}\n`);

const child = spawn('npx', ['tsx', 'scripts/populate-from-card-names.ts', issuer, maxCards], {
  stdio: 'inherit',
  env: { ...process.env, ...envVars },
});

child.on('exit', (code) => {
  process.exit(code);
});
