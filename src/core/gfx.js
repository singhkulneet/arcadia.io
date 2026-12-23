import * as THREE from 'three'

/** A WebGLRenderer configured the way every 3D game here wants it. */
export function createRenderer(ctx, opts = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas: ctx.canvas,
    antialias: ctx.quality.level >= 2 && ctx.view.dpr < 2, // at high density the edge blur isn't worth the battery
    powerPreference: ctx.quality.tier === 'max' ? 'high-performance' : 'default',
    stencil: false,
    ...opts,
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = ctx.quality.shadows
  return renderer
}

export function applyView(renderer, camera, view) {
  renderer.setPixelRatio(view.dpr)
  renderer.setSize(view.w, view.h, false)
  camera.aspect = view.w / view.h
  camera.updateProjectionMatrix()
}
