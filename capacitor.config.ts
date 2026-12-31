/**
 * Capacitor Android configuration for "Yemen 2076: Future Horizons".
 * Uses a self-contained config shape so local TypeScript checks succeed
 * even before @capacitor/cli is installed in CI/CD or Android packaging.
 */
interface CapacitorConfigShape {
  appId: string;
  appName: string;
  webDir: string;
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
  };
  server: {
    androidScheme: string;
  };
  plugins?: {
    SplashScreen?: {
      launchShowDuration?: number;
      backgroundColor?: string;
      showSpinner?: boolean;
    };
  };
}

const config: CapacitorConfigShape = {
  appId: 'com.yemen2076.futurehorizons',
  appName: 'اليمن 2076',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#0a0f1c',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#0a0f1c',
      showSpinner: false,
    },
  },
};

export default config;
