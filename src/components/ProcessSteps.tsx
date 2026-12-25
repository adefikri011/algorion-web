import { steps } from '../data/content'
import { StepDiagramFallback } from './StaticFallback'

interface ProcessStepsProps {
  showFallback: boolean
}

export function ProcessSteps({ showFallback }: ProcessStepsProps) {
  return (
    <section id="jargon" className="jargon" aria-labelledby="jargon-title">
      <header className="jargon__head">
        <div className="jargon__head-inner">
          <h2 id="jargon-title" className="section-title">
            Jargon Kami
          </h2>
        </div>
      </header>

      {steps.map((step, index) => (
        <article
          key={step.judul}
          className={`step step--${index + 1}`}
          aria-labelledby={`langkah-${index + 1}`}
        >
          <div className="step__inner">
            <div
              className="step__anchor"
              data-scene-anchor={`step-${index + 1}`}
              data-scene-radius="0.8"
              aria-hidden="true"
            >
              {showFallback && <StepDiagramFallback step={index as 0 | 1 | 2} />}
            </div>

            <div className="step__copy">
              <h3
                id={`langkah-${index + 1}`}
                className="step__title"
                aria-label={step.judul}
              >
                {step.baris.map((baris) => (
                  <span key={baris} className="step__line" aria-hidden="true">
                    {baris}
                  </span>
                ))}
              </h3>
              <p className="step__body">{step.isi}</p>
            </div>
          </div>
        </article>
      ))}
    </section>
  )
}
