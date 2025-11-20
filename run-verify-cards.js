require('dotenv').config();
require('ts-node').register({
  transpileOnly: true,
  compilerOptions: {
    module: 'commonjs',
    target: 'es2017',
    esModuleInterop: true,
    moduleResolution: 'node',
  },
});

require('./scripts/verify-card-availability.ts');
