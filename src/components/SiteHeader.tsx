import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu as MenuIcon, X } from 'lucide-react'
import logoUrl from '../assets/logo.webp'
import { instagramUrl, siteConfig } from '../config/site'
import { InstagramIcon } from './icons'

const MENU_ID = 'menu-utama'
const NAV_LINKS = [
  { id: 'jargon', label: 'Jargon' },
  { id: 'yel-yel', label: 'Yel-yel' },
  { id: 'video', label: 'Video' },
] as const

function useActiveSection() {
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    let raf = 0

    const measure = () => {
      raf = 0
      const line = window.innerHeight * 0.4
      let next: string | null = null
      for (const link of NAV_LINKS) {
        const node = document.getElementById(link.id)
        if (!node) continue
        const rect = node.getBoundingClientRect()
        if (rect.top <= line && rect.bottom > line) {
          next = link.id
          break
        }
      }
      setActive(next)
    }

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(measure)
    }

    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      if (raf) window.cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  return active
}

export function SiteHeader() {
  const active = useActiveSection()
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const html = document.documentElement
    const prevHtmlOverflow = html.style.overflow
    const prevBodyOverflow = document.body.style.overflow
    html.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'

    const toggle = toggleRef.current
    const panel = panelRef.current
    const getFocusable = () =>
      panel
        ? Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'))
        : []

    panel?.querySelector<HTMLElement>('[data-menu-close]')?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return
      }
      if (event.key !== 'Tab') return

      const items = getFocusable()
      if (items.length === 0) {
        event.preventDefault()
        return
      }

      const first = items[0]
      const last = items[items.length - 1]
      const current = document.activeElement
      const inside = panel?.contains(current) ?? false

      if (event.shiftKey) {
        if (!inside || current === first) {
          event.preventDefault()
          last.focus()
        }
      } else if (!inside || current === last) {
        event.preventDefault()
        first.focus()
      }
    }

    const desktop = window.matchMedia('(min-width: 900px)')
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) setOpen(false)
    }

    document.addEventListener('keydown', onKeyDown)
    desktop.addEventListener('change', onBreakpoint)

    return () => {
      html.style.overflow = prevHtmlOverflow
      document.body.style.overflow = prevBodyOverflow
      document.removeEventListener('keydown', onKeyDown)
      desktop.removeEventListener('change', onBreakpoint)
      toggle?.focus()
    }
  }, [open])

  return (
    <header className="site-header">
      <a className="site-header__brand" href="#atas" aria-label="ALGORION IV, kembali ke atas">
        <img src={logoUrl} alt="" width="42" height="42" className="site-header__mark" />
        <span className="site-header__word">
          ALGORION <span>IV</span>
        </span>
      </a>

      <nav className="site-header__nav" aria-label="Navigasi bagian">
        {NAV_LINKS.map((link) => {
          const isActive = active === link.id
          return (
            <a
              key={link.id}
              href={`#${link.id}`}
              aria-current={isActive ? 'location' : undefined}
            >
              {link.label}
            </a>
          )
        })}
      </nav>

      <a
        className="site-header__ig"
        href={instagramUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Instagram ALGORION ${siteConfig.instagram.handle} (tab baru)`}
      >
        <InstagramIcon size={18} strokeWidth={1.9} />
        <span>Instagram</span>
        <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
      </a>

      <button
        ref={toggleRef}
        type="button"
        className="site-header__toggle"
        aria-expanded={open}
        aria-controls={MENU_ID}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <MenuIcon size={20} strokeWidth={2.1} aria-hidden="true" />
        <span>Menu</span>
      </button>

      {open && (
        <div
          id={MENU_ID}
          ref={panelRef}
          className="menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu utama"
        >
          <div className="menu__top">
            <span className="menu__brand">
              ALGORION <span>IV</span>
            </span>
            <button
              type="button"
              className="menu__close"
              data-menu-close
              onClick={() => setOpen(false)}
            >
              <span>Tutup</span>
              <X size={22} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>

          <nav className="menu__nav" aria-label="Navigasi bagian">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className="menu__link"
                aria-current={active === link.id ? 'location' : undefined}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="menu__foot">
            <a
              className="menu__ig"
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram ALGORION ${siteConfig.instagram.handle} (tab baru)`}
              onClick={() => setOpen(false)}
            >
              <InstagramIcon size={20} strokeWidth={2} />
              <span>Instagram</span>
              <ArrowUpRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </a>
            <p className="menu__handle">{siteConfig.instagram.handle}</p>
          </div>
        </div>
      )}
    </header>
  )
}
