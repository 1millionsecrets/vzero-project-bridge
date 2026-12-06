import { ClientOnly } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { listCapsules } from '@/lib/capsules.functions'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import useSWR from 'swr'
import { Eye } from 'lucide-react'
import { findCapsule, matchesFilter, type Capsule, type CapsulesResponse, type Filter, type Tier } from '@/lib/capsules'
import { CapsuleCard } from './capsule-card'
import { FounderPolicyButton } from './founder-policy'
import { LaunchCaption } from './launch-caption'
import { SealModal } from './seal-modal'
import { SealedShareCard } from './sealed-share-card'
import { TopHud } from './top-hud'
import { WelcomeOverlay } from './welcome-overlay'

const GalaxySceneLazy = lazy(() => import('./galaxy-scene'))
const sceneFallback = (
  <div className="flex size-full items-center justify-center">
    <span className="font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">Calibrating orbit…</span>
  </div>
)
function GalaxyScene(props: React.ComponentProps<typeof GalaxySceneLazy>) {
  return (
    <ClientOnly fallback={sceneFallback}>
      <Suspense fallback={sceneFallback}>
        <GalaxySceneLazy {...props} />
      </Suspense>
    </ClientOnly>
  )
}

const fetcher = (): Promise<CapsulesResponse> => listCapsules()

export function SecretsApp({ initialSecretId }: { initialSecretId: number | null }) {
  const { data, mutate } = useSWR('/api/capsules', fetcher, { refreshInterval: 20000 })
  const capsules = useMemo(() => data?.capsules ?? [], [data])
  const total = data?.total ?? 0
  const nextNumber = capsules.reduce((max, c) => Math.max(max, c.id), 0) + 1

  const [welcomeOpen, setWelcomeOpen] = useState(initialSecretId == null)
  const [modalOpen, setModalOpen] = useState(false)
  const [modalTier, setModalTier] = useState<Tier>('standard')
  const [filter, setFilter] = useState<Filter>('all')
  const [focusId, setFocusId] = useState<number | null>(null)
  const [sealed, setSealed] = useState<Capsule | null>(null)
  const [launching, setLaunching] = useState<Capsule | null>(null)
  const [newIds, setNewIds] = useState<Set<number>>(() => new Set())
  const [menusHidden, setMenusHidden] = useState(false)
  const deepLinkHandled = useRef(false)

  useEffect(() => {
    if (deepLinkHandled.current || !data || initialSecretId == null) return
    deepLinkHandled.current = true
    if (data.capsules.some((c) => c.id === initialSecretId)) setFocusId(initialSecretId)
  }, [data, initialSecretId])

  const launchingId = launching?.id
  const visible = useMemo(
    () => capsules.filter((c) => c.id !== launchingId && matchesFilter(c, filter)),
    [capsules, filter, launchingId],
  )
  const focused = focusId != null ? capsules.find((c) => c.id === focusId) ?? null : null

  const openModal = useCallback((tier: Tier) => {
    setWelcomeOpen(false)
    setFocusId(null)
    setModalTier(tier)
    setModalOpen(true)
  }, [])
  const closeWelcome = useCallback(() => setWelcomeOpen(false), [])
  const closeModal = useCallback(() => setModalOpen(false), [])
  const closeCard = useCallback(() => setFocusId(null), [])
  const closeSealed = useCallback(() => setSealed(null), [])
  const hideMenus = useCallback(() => {
    setWelcomeOpen(false)
    setFocusId(null)
    setMenusHidden(true)
  }, [])
  const showMenus = useCallback(() => setMenusHidden(false), [])

  const select = useCallback((id: number) => {
    setWelcomeOpen(false)
    setFocusId(id)
  }, [])

  const search = useCallback(
    (query: string) => {
      const match = findCapsule(query, capsules)
      if (!match) return false
      if (!matchesFilter(match, filter)) setFilter('all')
      select(match.id)
      return true
    },
    [capsules, filter, select],
  )

  const randomWarp = useCallback(() => {
    const pool = visible.length > 0 ? visible : capsules
    const candidates = pool.length > 1 ? pool.filter((c) => c.id !== focusId) : pool
    if (candidates.length === 0) return false
    const pick = candidates[Math.floor(Math.random() * candidates.length)]
    if (!pick) return false
    if (!matchesFilter(pick, filter)) setFilter('all')
    select(pick.id)
    return true
  }, [visible, capsules, focusId, filter, select])

  const handleSealed = useCallback(
    (capsule: Capsule) => {
      setModalOpen(false)
      setFilter('all')
      setFocusId(null)
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (reducedMotion) setNewIds((prev) => new Set(prev).add(capsule.id))
      mutate(
        (current) => ({
          capsules: [...(current?.capsules ?? []), capsule],
          total: (current?.total ?? 0) + 1,
          unlocked: current?.unlocked ?? false,
        }),
        { revalidate: true },
      )
      if (reducedMotion) setSealed(capsule)
      else setLaunching(capsule)
    },
    [mutate],
  )

  const finishLaunch = useCallback(() => {
    setLaunching((current) => {
      if (current) setSealed(current)
      return null
    })
  }, [])

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-background">
      <h1 className="sr-only">1MILLIONSECRETS — a vault of secrets orbiting until January 1, 2035</h1>
      <div className="absolute inset-0">
        <GalaxyScene
          capsules={visible}
          focusId={focusId}
          newIds={newIds}
          nextNumber={nextNumber}
          onSelect={select}
          launching={launching}
          onLaunchDone={finishLaunch}
        />
      </div>

      {launching && <LaunchCaption key={launching.id} capsule={launching} onSkip={finishLaunch} />}

      {!menusHidden && (
        <TopHud
          total={total}
          filter={filter}
          onFilterChange={setFilter}
          onSeal={openModal}
          onSearch={search}
          onRandomWarp={randomWarp}
          onHideMenus={hideMenus}
        />
      )}

      {welcomeOpen && !focused && !modalOpen && !menusHidden && (
        <WelcomeOverlay nextNumber={nextNumber} onExplore={closeWelcome} onSeal={openModal} />
      )}

      {focused && !modalOpen && !sealed && (
        <CapsuleCard
          key={focused.id}
          capsule={focused}
          onClose={closeCard}
          onReactionsChange={(id, reactions) =>
            mutate(
              (cur) =>
                cur && { ...cur, capsules: cur.capsules.map((c) => (c.id === id ? { ...c, reactions } : c)) },
              { revalidate: false },
            )
          }
        />
      )}

      {modalOpen && <SealModal nextNumber={nextNumber} initialTier={modalTier} onClose={closeModal} onSealed={handleSealed} />}

      {sealed && (
        <SealedShareCard
          capsule={sealed}
          onClose={closeSealed}
          onView={() => {
            setSealed(null)
            setFocusId(sealed.id)
          }}
        />
      )}

      {!menusHidden && <FounderPolicyButton />}

      {menusHidden && (
        <button
          type="button"
          onClick={showMenus}
          className="glass absolute right-3 bottom-3 z-30 flex h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold text-foreground shadow-[0_0_24px_-8px_var(--primary)] transition hover:border-primary/60 hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
        >
          <Eye className="size-4 text-primary" aria-hidden="true" />
          Show Menus
        </button>
      )}

      {!menusHidden && !focused && !welcomeOpen && !modalOpen && !sealed && (
        <p className="pointer-events-none absolute inset-x-0 bottom-4 z-10 text-center font-mono text-[10px] tracking-[0.25em] text-muted-foreground uppercase">
          Drag to rotate · Pinch or scroll to zoom · Tap a capsule
        </p>
      )}
    </main>
  )
}
