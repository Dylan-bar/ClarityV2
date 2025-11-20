require('ts-node').register({
  transpileOnly: true,
  compilerOptions: {
    module: 'esnext',
    moduleResolution: 'node'
  }
});

require('./scripts/classify-cobranded-cards.ts');
