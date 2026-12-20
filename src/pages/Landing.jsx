import { useEffect, useRef, useState } from 'react'
import { SimulatedBadge } from '../components/ui.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import LangToggle from '../components/LangToggle.jsx'
import { useTheme } from '../components/theme.js'
import { useLang } from '../components/i18n.js'

// Landing page shown before the role gate. Layout style inspired by modern SaaS
// landing pages; all text, icons and mock screens here are original.
// Usage: <Landing onEnter={() => ...} />  (onEnter opens the app / role gate)

const FEATURE_ICONS = [
  <path key="f1" d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" strokeLinejoin="round" />,
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
  </>,
  <path key="f3" d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />,
]

const ANIMATION_CSS = `
@keyframes ceg-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-14px) } }
@keyframes ceg-pulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
.ceg-float { animation: ceg-float 7s ease-in-out infinite; }
.ceg-float-slow { animation: ceg-float 10s ease-in-out infinite reverse; }
.ceg-pulse { animation: ceg-pulse 2s ease-in-out infinite; }
.ceg-reveal { opacity: 0; transform: translateY(24px); transition: opacity .7s ease, transform .7s ease; }
.ceg-reveal.ceg-in { opacity: 1; transform: none; }
.ceg-tilt { transition: transform .25s ease-out; transform-style: preserve-3d; }
@media (prefers-reduced-motion: reduce) {
  .ceg-float, .ceg-float-slow, .ceg-pulse { animation: none; }
  .ceg-reveal { opacity: 1; transform: none; transition: none; }
  .ceg-tilt { transition: none; }
}
`

// Fades a block in once it scrolls into view.
function Reveal({ children, className = '' }) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const show = seen || typeof IntersectionObserver === 'undefined'
  return (
    <div ref={ref} className={`ceg-reveal ${show ? 'ceg-in' : ''} ${className}`}>
      {children}
    </div>
  )
}

function Icon({ children }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {children}
    </svg>
  )
}

function Faq({ item }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-100"
      >
        {item.q}
        <span aria-hidden="true" className={`text-slate-400 transition-transform ${open ? 'rotate-45' : ''}`}>+</span>
      </button>
      {open && <p className="px-4 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>}
    </div>
  )
}

// Like a lamp dimming: Normal bright yellow, Warning amber (flickers), Reduced dim brown, Off dark with an outline
const BUILDING_THEME = {
  dark: {
    glow: true,
    windows: ['#fde047', '#f59e0b', '#8a5a0c', '#020617'],
    strokes: ['none', 'none', 'none', '#64748b'],
    left: '#1e293b',
    right: '#172033',
    top: '#334155',
    edge: '#334155',
    topEdge: '#475569',
    shadow: 0.45,
  },
  light: {
    windows: ['#fde047', '#f59e0b', '#a86a0c', '#334155'],
    strokes: ['none', 'none', 'none', 'none'],
    left: '#e2e8f0',
    right: '#cbd5e1',
    top: '#f1f5f9',
    edge: '#94a3b8',
    topEdge: '#94a3b8',
    shadow: 0.12,
  },
}
const BUILDING_STAGE_NAMES = ['Normal', 'Warning', 'Reduced', 'Off']

// Builds the polygon list for a 4-floor isometric building. Pure geometry, no data.
function buildingFloors() {
  const H = 50, cx = 200, A = 100, B = 50, base = 330
  const pts = (arr) => arr.map((p) => p.join(',')).join(' ')
  return [0, 1, 2, 3].map((i) => {
    const yt = base - (i + 1) * H
    const windows = []
    for (let side = 0; side < 2; side++) {
      for (let w = 0; w < 3; w++) {
        const x1 = (side === 0 ? cx - A : cx) + w * 33 + 8
        const x2 = x1 + 20
        const yAt = (x) => yt + (side === 0 ? (x - (cx - A)) * 0.5 : B - (x - cx) * 0.5) + 12
        windows.push(pts([[x1, yAt(x1)], [x2, yAt(x2)], [x2, yAt(x2) + 22], [x1, yAt(x1) + 22]]))
      }
    }
    return {
      left: pts([[cx - A, yt], [cx, yt + B], [cx, yt + B + H], [cx - A, yt + H]]),
      right: pts([[cx, yt + B], [cx + A, yt], [cx + A, yt + H], [cx, yt + B + H]]),
      top: pts([[cx, yt - B], [cx + A, yt], [cx, yt + B], [cx - A, yt]]),
      windows,
    }
  })
}
const FLOORS = buildingFloors()

// Isometric building. On its own, floors dim and switch off from the top down, then it loops.
// While the pointer (or keyboard focus) stays on it, the building is "left empty" and powers
// down floor by floor; leaving resets it.
function IsoBuilding() {
  const { theme } = useTheme()
  const { t: tr } = useLang()
  const C = BUILDING_THEME[theme === 'light' ? 'light' : 'dark']
  const reduce =
    typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [t, setT] = useState(reduce ? 7 : 0)
  const [hover, setHover] = useState(false)

  useEffect(() => {
    if (reduce) return undefined
    const id = hover
      ? setInterval(() => setT((v) => Math.min(v + 1, 9)), 850) // 9 = every floor is Off
      : setInterval(() => setT((v) => (v + 1) % 16), 1150)
    return () => clearInterval(id)
  }, [reduce, hover])

  const start = () => {
    if (reduce) return
    setT(0)
    setHover(true)
  }
  const stop = () => {
    if (reduce) return
    setT(0)
    setHover(false)
  }

  return (
    <figure className="mx-auto w-full max-w-sm">
      <svg
        viewBox="0 0 400 380"
        role="img"
        aria-label={tr('land.buildingAria')}
        className="w-full cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:outline-emerald-500"
        tabIndex={0}
        onPointerEnter={start}
        onPointerLeave={stop}
        onFocus={start}
        onBlur={stop}
      >
        <defs>
          <filter id="ceg-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <ellipse cx="200" cy="372" rx="140" ry="14" fill="#000000" opacity={C.shadow} />
        {FLOORS.map((f, i) => {
          const stage = Math.max(0, Math.min(3, t - (3 - i) * 2))
          return (
            <g key={i}>
              <polygon points={f.left} fill={C.left} stroke={C.edge} strokeWidth="0.7" />
              <polygon points={f.right} fill={C.right} stroke={C.edge} strokeWidth="0.7" />
              <polygon points={f.top} fill={C.top} stroke={C.topEdge} strokeWidth="0.7" />
              {f.windows.map((w, j) => (
                <polygon
                  key={j}
                  points={w}
                  fill={C.windows[stage]}
                  stroke={C.strokes[stage]}
                  strokeWidth={C.strokes[stage] === 'none' ? '0' : '0.9'}
                  opacity={stage === 1 && t % 2 ? 0.85 : 1}
                  filter={C.glow && stage === 0 ? 'url(#ceg-glow)' : undefined}
                  style={{ transition: 'fill .5s, opacity .5s' }}
                />
              ))}
            </g>
          )
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
        {BUILDING_STAGE_NAMES.map((n, i) => (
          <span key={n} className="inline-flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-sm ${i === 3 ? 'border border-slate-500' : ''}`}
              style={{ background: C.windows[i] }}
              aria-hidden="true"
            />
            {tr(`stage.${n}`)}
          </span>
        ))}
      </figcaption>
      <p className="mt-1 text-center text-xs text-slate-500">
        {hover ? tr('land.hoverActive') : tr('land.hoverIdle')}
      </p>
    </figure>
  )
}

function PreviewMock() {
  const { t, lang } = useLang()
  const { theme } = useTheme()
  const ref = useRef(null)
  const key = `${lang}-${theme}`
  const base = import.meta.env.BASE_URL + 'video/'
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  // Play only while on screen.
  useEffect(() => {
    const v = ref.current
    if (!v || reduce) return undefined
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause() }, { threshold: 0.25 })
    io.observe(v)
    return () => io.disconnect()
  }, [key, reduce])

  return (
    <div className="relative mx-auto w-full max-w-4xl">
      <div className="pointer-events-none absolute -inset-x-8 -inset-y-6 -z-10 rounded-[3rem] bg-emerald-300/25 blur-3xl dark:bg-emerald-500/10" aria-hidden="true" />
      <div className="rounded-[1.75rem] border border-white/80 bg-white/70 p-2.5 shadow-2xl shadow-emerald-900/10 ring-1 ring-slate-200/80 backdrop-blur dark:border-slate-700/60 dark:bg-slate-900/70 dark:shadow-black/50 dark:ring-slate-800 sm:p-3.5">
        <div className="flex items-center gap-2 px-3 pb-3 pt-1.5">
          <span className="h-3 w-3 rounded-full bg-red-400" aria-hidden="true" />
          <span className="h-3 w-3 rounded-full bg-amber-400" aria-hidden="true" />
          <span className="h-3 w-3 rounded-full bg-emerald-400" aria-hidden="true" />
          <span className="mx-auto text-xs text-slate-500 dark:text-slate-400">campus-energy-guard.vercel.app</span>
          <span className="w-12" aria-hidden="true" />
        </div>
        <video
          key={key}
          ref={ref}
          className="block aspect-video w-full rounded-xl border border-slate-200 bg-white object-cover dark:border-slate-700 dark:bg-slate-950"
          src={`${base}demo-${key}.mp4`}
          poster={`${base}demo-poster-${key}.jpg`}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={t('land.demoNote')}
        />
      </div>
      <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">{t('land.demoNote')}</p>
    </div>
  )
}

export default function Landing({ onEnter }) {
  const { t } = useLang()
  // The header blends into the page at the top and gets a backdrop + line once scrolled.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const enter = () => {
    if (typeof onEnter === 'function') onEnter()
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-gradient-to-b from-emerald-50 via-white to-slate-50 text-slate-900 dark:bg-slate-950 dark:bg-[radial-gradient(1200px_520px_at_50%_-120px,rgba(16,185,129,0.16),transparent_65%)] dark:text-slate-100">
      <style>{ANIMATION_CSS}</style>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] overflow-hidden" aria-hidden="true">
        <div className="ceg-float absolute -left-24 top-24 h-72 w-72 rounded-full bg-emerald-300/30 dark:bg-emerald-500/15 blur-3xl" />
        <div className="ceg-float-slow absolute -right-20 top-40 h-80 w-80 rounded-full bg-sky-300/30 dark:bg-sky-500/10 blur-3xl" />
      </div>
      <header
        className={`sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-150 ${
          scrolled
            ? 'border-slate-200/70 bg-white/75 backdrop-blur-md dark:border-slate-800/70 dark:bg-slate-950/70'
            : 'border-transparent bg-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2 font-bold tracking-tight dark:tracking-tight dark:text-slate-100">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-600 text-white dark:text-white dark:shadow-sm dark:shadow-emerald-950/50">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
            </svg>
          </span>
          Campus Energy Guard
        </div>
<div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        <button
          type="button"
          onClick={enter}
          className="inline-flex h-8 min-w-[5.25rem] items-center justify-center rounded-full border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900 px-3 text-sm font-semibold hover:bg-slate-50 dark:text-slate-100 dark:hover:border-emerald-500/60 dark:hover:bg-slate-800"
        >
          {t('land.signIn')}
        </button>
        </div>
        </div>
      </header>

      <main className="relative">
        <section className="mx-auto max-w-4xl px-4 pb-12 pt-10 text-center sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white dark:border-emerald-500/30 dark:bg-emerald-500/10 px-3 py-1 text-[11px] font-bold tracking-[0.18em] text-emerald-800 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" aria-hidden="true" />
            {t('land.eyebrow')}
          </span>
          <h1 className="mt-6 font-serif text-4xl font-bold tracking-tight dark:text-slate-50 sm:text-6xl">
            {t('land.h1a')}
            <span className="block text-slate-500 dark:text-slate-400">{t('land.h1b')}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
            {t('land.lead')}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={enter}
              className="rounded-full bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700 dark:shadow-emerald-950/50 dark:hover:bg-emerald-500"
            >
              {t('land.open')}
            </button>
            <a
              href="#how-it-works"
              className="rounded-full border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900 px-6 py-3 text-sm font-semibold hover:bg-slate-50 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
            >
              {t('land.how')}
            </a>
          </div>
        </section>

        <section className="px-4 pb-16">
          <PreviewMock />
        </section>

        <Reveal>
          <section className="mx-auto grid max-w-5xl items-center gap-8 px-4 pb-16 md:grid-cols-2">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-slate-500 dark:text-emerald-400">{t('land.watch')}</p>
              <h2 className="mt-2 font-serif text-3xl font-bold dark:font-bold dark:text-slate-50">{t('land.floorTitle')}</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                {t('land.floorText')}
              </p>
              <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <SimulatedBadge />
                {t('land.illustration')}
              </p>
            </div>
            <IsoBuilding />
          </section>
        </Reveal>

        <Reveal><section className="mx-auto max-w-6xl px-4 pb-16">
          <p className="text-center text-xs font-bold tracking-[0.18em] text-slate-500 dark:text-emerald-400">{t('land.choose')}</p>
          <h2 className="mt-2 text-center font-serif text-3xl font-bold dark:font-bold dark:text-slate-50">{t('land.threeScreens')}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {t('land.features').map((f, i) => (
              <article key={f.title} className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-6 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:shadow-lg dark:hover:border-emerald-500/40 dark:hover:shadow-xl dark:hover:shadow-black/40">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-1 dark:ring-emerald-500/25">
                  <Icon>{FEATURE_ICONS[i]}</Icon>
                </span>
                <p className="mt-4 text-[11px] font-bold tracking-[0.18em] text-slate-500 dark:text-slate-400">{f.tag}</p>
                <h3 className="mt-1 text-lg font-semibold dark:font-semibold dark:text-slate-100">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{f.text}</p>
              </article>
            ))}
          </div>
        </section></Reveal>

        <Reveal><section id="how-it-works" className="px-4 py-16 text-slate-900 dark:text-white">
          <div className="mx-auto max-w-5xl">
            <p className="text-center text-xs font-bold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">{t('land.howTag')}</p>
            <h2 className="mt-2 text-center font-serif text-3xl font-bold">{t('land.howTitle')}</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {t('land.steps').map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-sm font-bold text-white dark:text-slate-950">
                    {i + 1}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:font-semibold dark:text-slate-100">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{s.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('land.timing')}
            </p>
          </div>
        </section></Reveal>

        <Reveal><section className="mx-auto max-w-3xl px-4 py-16">
          <p className="text-center text-xs font-bold tracking-[0.18em] text-slate-500 dark:text-emerald-400">{t('land.faqTag')}</p>
          <h2 className="mt-2 text-center font-serif text-3xl font-bold dark:font-bold dark:text-slate-50">{t('land.faqTitle')}</h2>
          <div className="mt-8 space-y-3">
            {t('land.faq').map((item) => (
              <Faq key={item.q} item={item} />
            ))}
          </div>
        </section></Reveal>

        <Reveal><section className="px-4 pb-16">
          <div className="mx-auto max-w-3xl rounded-2xl bg-emerald-600 dark:border dark:border-emerald-500/30 dark:bg-gradient-to-br dark:from-emerald-600 dark:to-emerald-800 px-6 py-10 text-center text-white dark:text-white dark:shadow-xl dark:shadow-black/40">
            <h2 className="font-serif text-2xl font-bold sm:text-3xl">{t('land.ctaTitle')}</h2>
            <p className="mt-2 text-sm text-emerald-50">{t('land.ctaText')}</p>
            <button
              type="button"
              onClick={enter}
              className="mt-5 rounded-full bg-white dark:bg-slate-950 px-6 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-slate-900"
            >
              {t('land.open')}
            </button>
          </div>
        </section></Reveal>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
        {t('land.footer')}
        <span className="mt-1 block">EUL Mouflons - Ferhat Cemoğlu · Sinem Birinci · Furkan Akdağ</span>
      </footer>
    </div>
  )
}
