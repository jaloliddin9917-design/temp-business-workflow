import { useState } from 'react'
import BlueprintCanvas from './blueprint/BlueprintCanvas'
import { scenes } from './blueprint/scenes'
import './App.css'

export default function App() {
  // deep-link the current example via the URL hash (#saas, #bank, …)
  const fromHash = scenes.findIndex((s) => s.id === window.location.hash.slice(1))
  const [active, setActive] = useState(fromHash < 0 ? 0 : fromHash)
  const entry = scenes[active]

  const select = (i: number) => {
    setActive(i)
    window.location.hash = scenes[i].id
  }

  return (
    <div className="app">
      {/* key → remount on scene change so the camera re-fits the new diagram */}
      <BlueprintCanvas key={entry.id} scene={entry.scene} />

      <header className="scene-head">
        {entry.scene.title && <h1>{entry.scene.title}</h1>}
        {entry.scene.caption && <p>{entry.scene.caption}</p>}
      </header>

      <nav className="scene-tabs" aria-label="Business workflow examples">
        {scenes.map((s, i) => (
          <button key={s.id} className={i === active ? 'active' : ''} onClick={() => select(i)}>
            {s.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
