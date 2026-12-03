// Native behaviour for the Android app: status bar, splash screen, back button and touch feedback.
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { StatusBar, Style } from '@capacitor/status-bar'
import { SplashScreen } from '@capacitor/splash-screen'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

export const native = Capacitor.isNativePlatform()

export async function setupNative() {
  if (!native) return
  document.documentElement.classList.add('native')
  try {
    await StatusBar.setOverlaysWebView({ overlay: true })
    await StatusBar.setStyle({ style: Style.Light })
  } catch { /* status bar unavailable */ }
  App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else App.exitApp() })
  requestAnimationFrame(() => { SplashScreen.hide({ fadeOutDuration: 220 }).catch(() => {}) })
}

/** A light tap on supported phones. */
export function tap() { if (native) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}) }
