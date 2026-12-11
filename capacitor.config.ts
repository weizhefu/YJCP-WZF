import type { CapacitorConfig } from '@capacitor/cli';

/** Capacitor configuration for the Android wrapper. */
const config: CapacitorConfig = {
  appId: 'com.imgtk.app',
  appName: '一键修图',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { allowMixedContent: false },
};

export default config;
