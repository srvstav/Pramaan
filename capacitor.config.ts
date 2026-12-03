import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'in.pramaan.app',
  appName: 'Pramaan',
  webDir: 'dist',
  backgroundColor: '#f3f0e6',
  plugins: {
    SplashScreen: { launchShowDuration: 1200, launchAutoHide: false, backgroundColor: '#f3f0e6', showSpinner: false },
  },
}
export default config
