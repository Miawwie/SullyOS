import { build } from 'esbuild';

const routes = {
  'elevenlabs/stt': 'api/elevenlabs/stt.ts',
  'elevenlabs/tts': 'api/elevenlabs/tts.ts',
  'fishaudio/stt': 'api/fishaudio/stt.ts',
  'fishaudio/tts': 'api/fishaudio/tts.ts',
  'minimax/bake-voice': 'api/minimax/bake-voice.ts',
  'minimax/get-voice': 'api/minimax/get-voice.ts',
  'minimax/stt': 'api/minimax/stt.ts',
  'minimax/t2a': 'api/minimax/t2a.ts',
  'tokomi/pinterest': 'api/tokomi/pinterest.ts',
  'tokomi/product-image': 'api/tokomi/product-image.ts',
};

await build({
  entryPoints: Object.fromEntries(
    Object.entries(routes).map(([output, input]) => [output, input]),
  ),
  outdir: 'dist-server/api',
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  logLevel: 'info',
});
