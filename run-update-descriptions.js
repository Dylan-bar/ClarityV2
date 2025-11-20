require('esbuild').build({
  entryPoints: ['scripts/update-descriptions.ts'],
  bundle: true,
  platform: 'node',
  target: 'node16',
  outfile: 'scripts/update-descriptions.js',
  external: ['@supabase/supabase-js'],
}).then(() => {
  require('./scripts/update-descriptions.js');
}).catch(() => process.exit(1));
