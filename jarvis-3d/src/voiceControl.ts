import type { ObjectName, SceneApi } from './threeScene'

export interface VoiceApi {
  toggle: () => void
  start: () => void
  stop: () => void
  isListening: () => boolean
}

type CommandHandler = (phrase: string) => boolean

function showToast(message: string) {
  let toast = document.querySelector<HTMLDivElement>('#toast')
  if (!toast) {
    toast = document.createElement('div')
    toast.id = 'toast'
    toast.className = 'toast'
    document.body.appendChild(toast)
  }
  toast.textContent = message
  toast.classList.add('visible')
  window.setTimeout(() => toast && toast.classList.remove('visible'), 1500)
}

export function setupVoice(scene: SceneApi, onUiUpdate: (state: {
  listening: boolean
  selected: string
  last: string
}) => void): VoiceApi {
  const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition
  let recognition: any = null
  let listening = false
  let lastCommand = '—'

  const updateUi = () => {
    const selected = scene.getSelectedName() ?? 'none'
    onUiUpdate({ listening, selected, last: lastCommand })
  }

  function parseNumberInPhrase(phrase: string, fallback: number): number {
    const numMatch = phrase.match(/(-?\d+(?:\.\d+)*)/) // number like 10 or 2.5
    if (numMatch) return parseFloat(numMatch[1])
    const wordToNum: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5,
      six: 6, seven: 7, eight: 8, nine: 9, ten: 10
    }
    for (const word of Object.keys(wordToNum)) {
      if (phrase.includes(word)) return wordToNum[word]
    }
    return fallback
  }

  const moveHandler: CommandHandler = (p) => {
    const step = parseNumberInPhrase(p, 0.5)
    if (/left/.test(p)) { scene.moveSelected('x', -step); return true }
    if (/right/.test(p)) { scene.moveSelected('x', step); return true }
    if (/up/.test(p)) { scene.moveSelected('y', step); return true }
    if (/down/.test(p)) { scene.moveSelected('y', -step); return true }
    if (/forward/.test(p)) { scene.moveSelected('z', -step); return true }
    if (/back|backward/.test(p)) { scene.moveSelected('z', step); return true }
    return false
  }

  const rotateHandler: CommandHandler = (p) => {
    const deg = parseNumberInPhrase(p, 15)
    if (/left/.test(p)) { scene.rotateSelected('y', deg); return true }
    if (/right/.test(p)) { scene.rotateSelected('y', -deg); return true }
    if (/up/.test(p)) { scene.rotateSelected('x', -deg); return true }
    if (/down/.test(p)) { scene.rotateSelected('x', deg); return true }
    return false
  }

  const zoomHandler: CommandHandler = (p) => {
    const dz = parseNumberInPhrase(p, 1)
    if (/in/.test(p)) { scene.zoom(-dz); return true }
    if (/out/.test(p)) { scene.zoom(dz); return true }
    return false
  }

  const scaleHandler: CommandHandler = (p) => {
    if (/bigger|increase|grow/.test(p)) { scene.scaleSelected(1.2); return true }
    if (/smaller|decrease|shrink/.test(p)) { scene.scaleSelected(0.83); return true }
    return false
  }

  const colorHandler: CommandHandler = (p) => {
    const colors: Record<string, string> = {
      red: '#f7768e', green: '#9ece6a', blue: '#7aa2f7', yellow: '#e0af68', purple: '#bb9af7', orange: '#ff9e64', white: '#ffffff', black: '#000000'
    }
    for (const key of Object.keys(colors)) {
      if (p.includes(key)) { scene.setSelectedColor(colors[key]); return true }
    }
    return false
  }

  const selectHandler: CommandHandler = (p) => {
    const map: Record<string, ObjectName> = {
      cube: 'cube', box: 'cube', block: 'cube',
      sphere: 'sphere', ball: 'sphere',
      torus: 'torus', donut: 'torus'
    }
    for (const key of Object.keys(map)) {
      if (p.includes(key)) { scene.selectObject(map[key]); return true }
    }
    return false
  }

  const simpleHandlers: Array<[RegExp, () => void]> = [
    [/reset/, () => scene.reset()],
    [/spin/, () => scene.spinSelected(true)],
    [/(stop|pause).*spin/, () => scene.spinSelected(false)],
  ]

  const masterHandler: CommandHandler = (phrase) => {
    const p = phrase.toLowerCase()
    if (/^start (listening|voice)/.test(p)) { start(); return true }
    if (/^stop (listening|voice)/.test(p)) { stop(); return true }

    if (/^select /.test(p) || /(cube|sphere|torus|box|ball|donut)/.test(p)) {
      if (selectHandler(p)) return true
    }
    if (/^(move|go|shift)/.test(p) || /(left|right|up|down|forward|back)/.test(p)) {
      if (moveHandler(p)) return true
    }
    if (/^rotate/.test(p) || /(rotate|turn|spin).*(left|right|up|down)/.test(p)) {
      if (rotateHandler(p)) return true
    }
    if (/^zoom/.test(p) || /zoom (in|out)/.test(p)) {
      if (zoomHandler(p)) return true
    }
    if (/bigger|smaller|increase|decrease|grow|shrink/.test(p)) {
      if (scaleHandler(p)) return true
    }
    if (/color|colour|red|green|blue|yellow|purple|orange|white|black/.test(p)) {
      if (colorHandler(p)) return true
    }
    for (const [re, fn] of simpleHandlers) {
      if (re.test(p)) { fn(); return true }
    }
    return false
  }

  function start() {
    if (!SpeechRecognition) {
      showToast('Speech recognition not supported in this browser')
      return
    }
    if (!recognition) {
      recognition = new SpeechRecognition()
      recognition.lang = 'en-US'
      recognition.continuous = true
      recognition.interimResults = false
      recognition.maxAlternatives = 1

      recognition.onresult = (event: any) => {
        const index = event.resultIndex
        const transcript = event.results[index][0].transcript.trim()
        lastCommand = transcript
        const handled = masterHandler(transcript)
        if (!handled) showToast(`Unrecognized: ${transcript}`)
        updateUi()
      }
      recognition.onend = () => {
        // Auto-restart if listening flag still on
        if (listening) {
          try { recognition.start() } catch {}
        }
      }
      recognition.onerror = (e: any) => {
        showToast(`Speech error: ${e.error || 'unknown'}`)
      }
    }
    try {
      recognition.start()
      listening = true
      updateUi()
    } catch {}
  }

  function stop() {
    if (recognition) {
      try { recognition.stop() } catch {}
    }
    listening = false
    updateUi()
  }

  function toggle() {
    if (listening) stop(); else start()
  }

  updateUi()

  // Wire up UI button
  const micButton = document.querySelector<HTMLButtonElement>('#mic-button')
  micButton?.addEventListener('click', toggle)

  return {
    toggle, start, stop, isListening: () => listening
  }
}