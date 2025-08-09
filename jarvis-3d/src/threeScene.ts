import * as THREE from 'three'

export type ObjectName = 'cube' | 'sphere' | 'torus'

export interface SceneApi {
  canvas: HTMLCanvasElement
  selectObject: (name: ObjectName) => void
  getSelectedName: () => ObjectName | null
  moveSelected: (axis: 'x' | 'y' | 'z', delta: number) => void
  rotateSelected: (axis: 'x' | 'y' | 'z', degrees: number) => void
  scaleSelected: (factor: number) => void
  setSelectedColor: (cssColor: string) => void
  zoom: (delta: number) => void
  reset: () => void
  spinSelected: (on: boolean) => void
  update: (dt: number) => void
}

export function createScene(container: HTMLElement): SceneApi {
  const canvas = document.createElement('canvas')
  canvas.className = 'webgl'
  container.appendChild(canvas)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(container.clientWidth, container.clientHeight)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0b0f17)

  const camera = new THREE.PerspectiveCamera(
    60,
    container.clientWidth / container.clientHeight,
    0.1,
    1000
  )
  camera.position.set(4, 3, 7)

  // Lights
  const ambient = new THREE.AmbientLight(0xffffff, 0.4)
  scene.add(ambient)
  const dir = new THREE.DirectionalLight(0xffffff, 1)
  dir.position.set(5, 10, 7)
  scene.add(dir)

  // Grid and axes
  const grid = new THREE.GridHelper(20, 20, 0x2b3952, 0x1b2435)
  ;(grid.material as THREE.Material).opacity = 0.5
  ;(grid.material as THREE.Material).transparent = true
  scene.add(grid)

  const axes = new THREE.AxesHelper(3)
  scene.add(axes)

  // Objects
  const material = new THREE.MeshStandardMaterial({ color: 0x7aa2f7, roughness: 0.4, metalness: 0.1 })
  const cube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), material.clone())
  cube.position.set(-2, 0.6, 0)
  cube.name = 'cube'
  scene.add(cube)

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 16), material.clone())
  sphere.position.set(0, 0.8, 0)
  sphere.name = 'sphere'
  scene.add(sphere)

  const torus = new THREE.Mesh(new THREE.TorusKnotGeometry(0.6, 0.22, 120, 16), material.clone())
  torus.position.set(2.2, 1.0, 0)
  torus.name = 'torus'
  scene.add(torus)

  const nameToMesh: Record<ObjectName, THREE.Mesh> = {
    cube,
    sphere,
    torus
  }

  let selected: ObjectName | null = 'cube'
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.05, 64),
    new THREE.MeshBasicMaterial({ color: 0x9ece6a, side: THREE.DoubleSide })
  )
  selectionRing.rotation.x = -Math.PI / 2
  selectionRing.position.y = 0.01
  scene.add(selectionRing)

  function updateSelectionRing() {
    if (!selected) {
      selectionRing.visible = false
      return
    }
    const mesh = nameToMesh[selected]
    selectionRing.visible = true
    selectionRing.position.x = mesh.position.x
    selectionRing.position.z = mesh.position.z
    const scale = Math.max(mesh.scale.x, mesh.scale.y, mesh.scale.z)
    selectionRing.scale.setScalar(scale)
  }

  updateSelectionRing()

  function onResize() {
    const width = container.clientWidth
    const height = container.clientHeight
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  }
  window.addEventListener('resize', onResize)

  // Camera orbit-like simple controls via mouse dragging
  let isDragging = false
  let lastX = 0
  let lastY = 0
  let azimuth = 0
  let elevation = 0.4
  let radius = 10

  function updateCamera() {
    const target = new THREE.Vector3(0, 1, 0)
    const x = target.x + radius * Math.cos(elevation) * Math.sin(azimuth)
    const y = target.y + radius * Math.sin(elevation)
    const z = target.z + radius * Math.cos(elevation) * Math.cos(azimuth)
    camera.position.set(x, y, z)
    camera.lookAt(target)
  }

  function onPointerDown(e: PointerEvent) {
    isDragging = true
    lastX = e.clientX
    lastY = e.clientY
    canvas.setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: PointerEvent) {
    if (!isDragging) return
    const dx = e.clientX - lastX
    const dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY

    azimuth -= dx * 0.005
    elevation -= dy * 0.003
    elevation = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, elevation))
    updateCamera()
  }
  function onPointerUp(e: PointerEvent) {
    isDragging = false
    canvas.releasePointerCapture(e.pointerId)
  }
  function onWheel(e: WheelEvent) {
    radius += e.deltaY * 0.0025
    radius = Math.max(3, Math.min(30, radius))
    updateCamera()
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: true })

  // Animation
  const spinState: Record<ObjectName, boolean> = {
    cube: false,
    sphere: false,
    torus: false,
  }

  function update(dt: number) {
    if (spinState.cube) cube.rotation.y += 1.0 * dt
    if (spinState.sphere) sphere.rotation.y += 1.0 * dt
    if (spinState.torus) torus.rotation.y += 1.0 * dt
    updateSelectionRing()
    renderer.render(scene, camera)
  }

  // API
  function selectObject(name: ObjectName) {
    selected = name
    updateSelectionRing()
  }

  function getSelectedName(): ObjectName | null {
    return selected
  }

  function moveSelected(axis: 'x' | 'y' | 'z', delta: number) {
    if (!selected) return
    const mesh = nameToMesh[selected]
    mesh.position[axis] += delta
  }

  function rotateSelected(axis: 'x' | 'y' | 'z', degrees: number) {
    if (!selected) return
    const mesh = nameToMesh[selected]
    const radians = THREE.MathUtils.degToRad(degrees)
    mesh.rotation[axis] += radians
  }

  function scaleSelected(factor: number) {
    if (!selected) return
    const mesh = nameToMesh[selected]
    mesh.scale.multiplyScalar(factor)
    mesh.scale.clampScalar(0.2, 5)
  }

  function setSelectedColor(cssColor: string) {
    if (!selected) return
    const mesh = nameToMesh[selected]
    const mat = mesh.material as THREE.MeshStandardMaterial
    mat.color = new THREE.Color(cssColor)
  }

  function zoom(delta: number) {
    radius += delta
    radius = Math.max(3, Math.min(30, radius))
    updateCamera()
  }

  function reset() {
    cube.position.set(-2, 0.6, 0)
    cube.rotation.set(0, 0, 0)
    cube.scale.set(1, 1, 1)

    sphere.position.set(0, 0.8, 0)
    sphere.rotation.set(0, 0, 0)
    sphere.scale.set(1, 1, 1)

    torus.position.set(2.2, 1, 0)
    torus.rotation.set(0, 0, 0)
    torus.scale.set(1, 1, 1)

    azimuth = 0
    elevation = 0.4
    radius = 10
    updateCamera()
  }

  function spinSelected(on: boolean) {
    if (!selected) return
    spinState[selected] = on
  }

  // Initial camera
  updateCamera()

  return {
    canvas,
    selectObject,
    getSelectedName,
    moveSelected,
    rotateSelected,
    scaleSelected,
    setSelectedColor,
    zoom,
    reset,
    spinSelected,
    update
  }
}