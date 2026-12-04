import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from './bits'

/** A back button that returns to the previous screen, or to a sensible place when the page was opened directly. */
export function Back({ to, label = 'Back' }: { to: string; label?: string }) {
  const nav = useNavigate()
  const loc = useLocation()
  return (
    <button className="icon-btn back-btn" aria-label={label} title={label}
      onClick={() => (loc.key !== 'default' && window.history.length > 1 ? nav(-1) : nav(to))}><Icon.back /></button>
  )
}
