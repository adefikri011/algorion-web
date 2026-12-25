import { useState } from 'react'
import { ArrowUpRight, Play } from 'lucide-react'
import { siteConfig, videoEmbedUrl, videoWatchUrl } from '../config/site'

export function CinemaSection() {
  const [loaded, setLoaded] = useState(false)
  const { title, meta } = siteConfig.video

  return (
    <section id="video" className="cinema" aria-labelledby="video-title">
      <div className="cinema__inner">
        <header className="cinema__head">
          <h2 id="video-title" className="section-title">
            Video Kelompok
          </h2>
          <p className="section-lead cinema__lead">
            Video Internet Technology Kelompok 4 untuk HAKRAB 2026.
          </p>
        </header>

        <div className={`cinema__frame${loaded ? ' is-loaded' : ''}`}>
          {loaded ? (
            <iframe
              className="cinema__iframe"
              src={videoEmbedUrl}
              title={`Video kelompok ALGORION IV: ${title}`}
              allow="fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
            />
          ) : (
            <button
              type="button"
              className="cinema__facade"
              onClick={() => setLoaded(true)}
              aria-label={`Putar video kelompok ${title}`}
            >
              <span className="cinema__facade-title" aria-hidden="true">
                <span>Internet</span>
                <span>Technology</span>
              </span>

              <span className="cinema__facade-action">
                <span className="cinema__play" aria-hidden="true">
                  <Play size={26} fill="currentColor" strokeWidth={1.8} />
                </span>
                <span className="cinema__facade-cta">Putar video</span>
              </span>
            </button>
          )}
        </div>

        <div className="cinema__foot">
          <p className="cinema__caption">
            <span className="cinema__caption-title">{title}</span>
            <span aria-hidden="true"> · </span>
            {meta}
          </p>
          <a
            className="cinema__link"
            href={videoWatchUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Buka di Google Drive
            <ArrowUpRight size={16} strokeWidth={2} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  )
}
