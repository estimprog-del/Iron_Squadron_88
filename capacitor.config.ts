import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.github.estimprog.ironsquadron88',
  appName: 'Iron Squadron 88',
  webDir: 'dist',
  backgroundColor: '#04101e',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#04101e',
    allowMixedContent: false,
  },
};

export default config;
