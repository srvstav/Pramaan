import { useNavigate } from 'react-router-dom'
import { Icon } from './bits'

/**
 * A back button that always goes to a fixed parent screen. It does not use browser history, because the
 * site also runs inside sandboxed frames (the shared artifact viewer) and the Android WebView, where
 * history can belong to the host page or be empty.
 */
export function Back({ to, label = 'Back' }: { to: string; label?: string }) {
  const nav = useNavigate()
  return (
    <button type="button" className="icon-btn back-btn" aria-label={label} title={label}
      onClick={() => { nav(to); window.scrollTo(0, 0) }}><Icon.back /></button>
  )
}
