import BlueprintCanvas from './blueprint/BlueprintCanvas'
import { blueprintScene } from './blueprint/scene'
import './App.css'

export default function App() {
  return (
    <div className="app">
      <BlueprintCanvas scene={blueprintScene} />
    </div>
  )
}
