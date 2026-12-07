import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kingshop.app',
  appName: 'KING SHOP',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

config.server = {
  ...config.server,
  cleartext: true,
};

export default config;
