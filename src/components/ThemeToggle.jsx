import { useSyncExternalStore } from 'react'
import { getTheme, setTheme, subscribeTheme } from '../lib/theme.js'
import Icon from './PortalIcon.jsx'
import './ThemeToggle.css'

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme)
  return (
    <div className="theme-control">
      <span className="theme-label">Appearance</span>
      <div className="theme-options" role="group" aria-label="Color theme">
        {['light', 'dark'].map((mode) => (
          <button key={mode} type="button" aria-pressed={theme === mode} onClick={() => setTheme(mode)}>
            <Icon name={mode === 'light' ? 'sun' : 'moon'} />{mode === 'light' ? 'Light' : 'Dark'}
          </button>
        ))}
      </div>
    </div>
  )
}
