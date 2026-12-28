import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { CinemaSection } from './components/CinemaSection'
import { ClosingSection } from './components/ClosingSection'
import { GallerySection } from './components/GallerySection'
import { HeroBirth } from './components/HeroBirth'
import { BrandBadge } from './components/BrandBadge'
import { Countdown } from './components/Countdown'
import { ProcessSteps } from './components/ProcessSteps'
import { SceneBoundary } from './components/SceneBoundary'
import { YellStage } from './components/YellStage'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'

const NetworkStage = lazy(() => import('./scene/NetworkStage'))

function App() {
  const reducedMotion = usePrefersReducedMotion()
  const [sceneLive, setSceneLive] = useState(false)
  const [sceneFailed, setSceneFailed] = useState(false)

  // Bila skrip 3D tidak kunjung siap, pakai fallback statis agar pengalaman tidak kosong.
  useEffect(() => {
    if (reducedMotion || sceneFailed || sceneLive) return
    const timer = window.setTimeout(() => setSceneFailed(true), 9000)
    return () => window.clearTimeout(timer)
  }, [reducedMotion, sceneFailed, sceneLive])

  const handleSceneReady = useCallback(() => setSceneLive(true), [])

  const handleSceneError = useCallback(() => {
    setSceneLive(false)
    setSceneFailed(true)
  }, [])

  const live = sceneLive && !reducedMotion && !sceneFailed
  const showFallback = !live
  const renderScene = !reducedMotion && !sceneFailed

  return (
    <>
      <div className="site" id="atas">
        <BrandBadge />

        <main id="konten" className="site-main">
          <div id="panggung">
            <HeroBirth live={live} showFallback={showFallback} />
            <Countdown />
            <ProcessSteps showFallback={showFallback} />

            {renderScene && (
              <SceneBoundary onError={handleSceneError}>
                <Suspense fallback={null}>
                  <NetworkStage onReady={handleSceneReady} onError={handleSceneError} />
                </Suspense>
              </SceneBoundary>
            )}
          </div>

          <YellStage />
          <GallerySection />
          <CinemaSection />
          <ClosingSection />
        </main>
      </div>
    </>
  )
}

export default App
