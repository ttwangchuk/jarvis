import './style.css'
import { createScene } from './threeScene'
import { setupVoice } from './voiceControl'

const app = document.querySelector<HTMLDivElement>('#app')!

// Initialize 3D scene
const scene = createScene(app)

// HUD elements
const listeningEl = document.querySelector<HTMLSpanElement>('#listening-indicator')!
const selectedEl = document.querySelector<HTMLSpanElement>('#selected-name')!
const lastEl = document.querySelector<HTMLSpanElement>('#last-command')!
const micButton = document.querySelector<HTMLButtonElement>('#mic-button')!

// Voice control
setupVoice(scene, ({ listening, selected, last }) => {
  listeningEl.textContent = listening ? 'on' : 'off'
  selectedEl.textContent = selected
  lastEl.textContent = last
  micButton.setAttribute('aria-pressed', listening ? 'true' : 'false')
})

// Animation loop
let prev = performance.now()
function loop(now: number) {
  const dt = (now - prev) / 1000
  prev = now
  scene.update(dt)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)

// Optional: start listening on load if supported and user interacted.
// Browsers often require a user gesture, so we keep it manual via button.
