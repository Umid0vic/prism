import { track } from './input.js'
import {
  groupUniforms,
  cover,
  fragment,
  vertex,
  spring,
  uniforms,
  type Optics,
} from '@prism-glass/core'

type Lens = {
  canvas: HTMLCanvasElement
  group?: boolean
  radius: number
  settings: Optics
  fixedSample?: [number, number]
}

function ownsContact(surface: HTMLElement | null, held: Element | null) {
  const owner = surface?.classList.contains('pg-button-surface') ? surface.closest('button') : surface
  return owner?.contains(held)
}

function createKernel() {
  const buffer = document.createElement('canvas')
  const gl = buffer.getContext('webgl2', { alpha: true, antialias: false, depth: false })
  if (!gl) return null
  const program = gl.createProgram()
  if (!program) return null
  const compile = (kind: number, code: string) => {
    const shader = gl.createShader(kind)
    if (!shader) throw Error('Shader unavailable')
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? 'Shader error')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  compile(gl.VERTEX_SHADER, vertex)
  compile(gl.FRAGMENT_SHADER, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? 'Link error')
  gl.useProgram(program)
  const locations = new Map<string, WebGLUniformLocation | null>()
  buffer.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    kernel = null
  })
  return { gl, program, buffer, locations }
}

// Avoid one context per component preview. Each mounted scene owns just
// its texture. The shared program and scratch framebuffer survive route changes.
let kernel: ReturnType<typeof createKernel> = null
function pipeline(image: HTMLImageElement) {
  kernel ??= createKernel()
  if (!kernel) return null
  const { gl, program, buffer, locations } = kernel
  const texture = gl.createTexture()
  if (!texture) return null
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  if (gl.getError() !== gl.NO_ERROR) {
    gl.deleteTexture(texture)
    return null
  }
  gl.generateMipmap(gl.TEXTURE_2D)
  if (gl.getError() !== gl.NO_ERROR) {
    gl.deleteTexture(texture)
    return null
  }
  // Sample a tiny luminance map once per image. Keep the shadow estimate
  // on the CPU so drawing a moving lens never reads pixels back from GL.
  const probe = document.createElement('canvas')
  probe.width = probe.height = 48
  const pixels = probe.getContext('2d')
  pixels?.drawImage(image, 0, 0, 48, 48)
  const data = pixels?.getImageData(0, 0, 48, 48).data
  function ambient(u: number, v: number) {
    if (!data) return 0.5
    const index =
      (Math.min(47, Math.max(0, Math.floor(v * 48))) * 48 +
        Math.min(47, Math.max(0, Math.floor(u * 48)))) *
      4
    return (data[index]! * 0.2126 + data[index + 1]! * 0.7152 + data[index + 2]! * 0.0722) / 255
  }
  return {
    buffer,
    fit() {
      const viewport = image.getBoundingClientRect()
      const fit = cover({ width: image.naturalWidth, height: image.naturalHeight }, viewport)
      fit.x += viewport.x
      fit.y += viewport.y
      return fit
    },
    dispose() {
      gl.deleteTexture(texture)
    },
    paint(lens: Lens, light: [number, number], pressure: number, fit: ReturnType<typeof cover>) {
      const { canvas, settings, radius, fixedSample } = lens
      const bounds = canvas.getBoundingClientRect()
      const angle = (Number(canvas.parentElement?.dataset.tilt ?? 0) * Math.PI) / 180
      const width = angle ? canvas.offsetWidth : bounds.width
      const height = angle ? canvas.offsetHeight : bounds.height
      const box = {
        width,
        height,
        x: bounds.x + (bounds.width - width) / 2,
        y: bounds.y + (bounds.height - height) / 2,
        bottom: bounds.bottom,
        top: bounds.top,
      }
      if (!box.width || !box.height || box.bottom < -180 || box.top > innerHeight + 180) return
      gl.bindTexture(gl.TEXTURE_2D, texture)
      const area = fixedSample
        ? { x: fixedSample[0], y: fixedSample[1], width: box.width, height: box.height }
        : box
      const surface = canvas.parentElement!
      const cssRadius = getComputedStyle(surface).borderTopLeftRadius
      const curve = cssRadius.endsWith('px') ? parseFloat(cssRadius) : radius
      const values = uniforms(
        area,
        fit,
        curve,
        settings,
        [light[0] - box.x, light[1] - box.y],
        angle,
        pressure,
      )
      const row = lens.group
        ? groupUniforms(
            Array.from(surface.querySelectorAll<HTMLElement>(':scope > * > [data-pg-face]'), (face) => {
              const rect = face.getBoundingClientRect()
              return {
                x: rect.x - box.x,
                y: rect.y - box.y,
                width: rect.width,
                height: rect.height,
                radius: Number(face.dataset.pgFace),
                light: Number(face.style.getPropertyValue('--pg-contact')),
              }
            }),
          )
        : { cellCount: 0 }
      if (surface.classList.contains('pg')) {
        let total = 0,
          squared = 0
        for (let i = 0; i < 9; i++) {
          const value = ambient(
            (values.origin[0]! + width * (0.1 + 0.4 * (i % 3))) / fit.width,
            (values.origin[1]! + height * (0.1 + 0.4 * Math.floor(i / 3))) / fit.height,
          )
          total += value
          squared += value * value
        }
        const contrast = Math.sqrt(Math.max(0, squared / 9 - (total / 9) ** 2))
        const size = Math.min(1, Math.min(width, height) / 270)
        const alpha = (0.12 + size * 0.045 + contrast * 0.24 + pressure * 0.065).toFixed(2)
        const offset = Math.round(4 + size * 14 + pressure * 5)
        const softness = Math.round(11 + size * 30)
        const spread = Math.round(-2 - size * 7)
        const shadow = `0 ${offset}px ${softness}px ${spread}px rgb(7 11 31 / ${alpha})`
        if (surface.style.getPropertyValue('--pg-shadow') !== shadow)
          surface.style.setProperty('--pg-shadow', shadow)
      }
      const scale = Math.min(devicePixelRatio, 2, 2048 / Math.max(box.width, box.height))
      // Keep the backing store stable as the panel transforms. Sample its current screen rect.
      const panel =
        surface.classList.contains('pg-button-surface') ||
        surface.classList.contains('pg-card') ||
        surface.classList.contains('pg-cap') ||
        surface.parentElement?.classList.contains('pg-dialog')
      // During a sheet drag, reuse a small buffer for the blurred layer.
      // Its uniforms still use screen coordinates. Text stays at full resolution.
      const moving = surface.parentElement?.hasAttribute('data-resizing')
      const w = moving
          ? 256
          : Math.min(2048, Math.ceil((panel ? canvas.offsetWidth : box.width) * scale)),
        h = moving ? 384 : Math.min(2048, Math.ceil((panel ? canvas.offsetHeight : box.height) * scale))
      // Grow only. All lenses share one context and one texture per scene.
      if (buffer.width < w) buffer.width = w
      if (buffer.height < h) buffer.height = h
      gl.viewport(0, 0, w, h)
      for (const [key, value] of Object.entries({ ...values, ...row, sceneSize: values.span })) {
        if (!locations.has(key)) locations.set(key, gl.getUniformLocation(program, key))
        const location = locations.get(key) ?? null
        if (typeof value === 'number') gl.uniform1f(location, value)
        else if (key === 'cells') gl.uniform4fv(location, value)
        else if (key === 'heat' || key === 'radii') gl.uniform1fv(location, value)
        else gl.uniform2fv(location, value)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const ctx = canvas.getContext('2d', { alpha: true })
      if (!ctx || gl.isContextLost()) return
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(buffer, 0, buffer.height - h, w, h, 0, 0, w, h)
      if (!canvas.dataset.ready) canvas.dataset.ready = 'true'
    },
  }
}

export class SceneRenderer {
  private lenses = new Set<Lens>()
  private frame = 0
  private readonly dirty = new Set<Element>()
  private full = false
  // Translation does not trigger ResizeObserver. Repaint only the moving
  // lens unless lighting, scrolling or scene geometry changed as well.
  repaint = (node: HTMLElement) => {
    if (!this.pipe || !node.querySelector(':scope > canvas')) return
    this.dirty.add(node)
    if (!this.frame) this.frame = requestAnimationFrame(this.animate)
  }
  private pipe: ReturnType<typeof pipeline> = null
  private x = { position: 0, velocity: 0 }
  private y = { position: 0, velocity: 0 }
  private press = { position: 0, velocity: 0 }
  private held: Element | null = null
  private tx = 0
  private ty = 0
  private last = 0
  private animate = (now: number) => {
    this.frame = 0
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.033) : 1 / 60
    this.last = now
    this.x = spring(this.x, this.tx, dt)
    this.y = spring(this.y, this.ty, dt)
    const target = this.held ? 1 : 0
    this.press = spring(this.press, target, dt, 520, 32)
    const fit = this.pipe?.fit()
    if (!fit) return
    for (const lens of this.lenses) {
      const surface = lens.canvas.parentElement
      if (!this.full && (!surface || !this.dirty.has(surface))) continue
      const active = ownsContact(surface, this.held) || (!this.held && lens.canvas.dataset.pressed)
      if (active && this.press.position > 0) lens.canvas.dataset.pressed = 'true'
      else if (lens.canvas.dataset.pressed) delete lens.canvas.dataset.pressed
      this.pipe?.paint(lens, [this.x.position, this.y.position], active ? this.press.position : 0, fit)
    }
    this.full = false
    this.dirty.clear()
    if (this.press.position !== target) this.invalidate()
    if (this.x.position !== this.tx || this.y.position !== this.ty) this.invalidate()
  }
  invalidate = () => {
    this.full = true
    if (this.pipe && !this.frame) this.frame = requestAnimationFrame(this.animate)
  }
  add(lens: Lens) {
    this.lenses.add(lens)
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (lens.canvas.parentElement) this.repaint(lens.canvas.parentElement)
          })
    observer?.observe(lens.canvas)
    this.invalidate()
    return () => {
      this.lenses.delete(lens)
      observer?.disconnect()
    }
  }
  connect(image: HTMLImageElement, local: boolean) {
    this.tx = this.x.position = innerWidth * 0.32
    this.ty = this.y.position = 0
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const reset = () => {
      if (!media.matches && !this.held && this.tx === innerWidth * 0.32 && this.ty === 0) return
      this.held = null
      this.tx = innerWidth * 0.32
      this.ty = 0
      if (media.matches) {
        this.x = { position: this.tx, velocity: 0 }
        this.y = this.press = { position: 0, velocity: 0 }
      }
      this.invalidate()
    }
    const root = image.parentElement!
    const stop = track(root, (e) => {
      if (!e) return reset()
      if (media.matches || !(e.target instanceof Element)) return
      if (!this.held && e.target.closest('[data-pg-scene]') !== root) return
      if (e.type === 'pointerdown') {
        this.held = e.target
        // A tap may end before the next paint. Keep the flash local to the
        // touched lens and start it at the finger, even on a cold scene.
        this.x = { position: e.clientX, velocity: 0 }
        this.y = { position: e.clientY, velocity: 0 }
        this.press.velocity = (1 - this.press.position) * 18
        for (const { canvas } of this.lenses) {
          if (ownsContact(canvas.parentElement, this.held)) canvas.dataset.pressed = 'true'
          else delete canvas.dataset.pressed
        }
      }
      if (e.type === 'pointermove' && e.clientX === this.tx && e.clientY === this.ty) return
      this.tx = e.clientX
      this.ty = e.clientY
      this.invalidate()
    })
    media.addEventListener('change', reset)
    const hide = () => {
      for (const { canvas } of this.lenses) delete canvas.dataset.ready
    }
    const lost = (e: Event) => {
      e.preventDefault()
      hide()
    }
    let generation = 0
    let decoding = false
    const load = async () => {
      if (!visible || !image.complete || !image.naturalWidth || this.pipe || decoding) return
      const token = generation
      decoding = true
      try {
        await image.decode()
        if (
          token !== generation ||
          !image.isConnected ||
          !image.complete ||
          !image.naturalWidth ||
          !image.naturalHeight
        )
          return
        this.pipe = pipeline(image)
      } catch {
        if (token === generation) hide()
        return
      } finally {
        if (token === generation) decoding = false
      }
      this.pipe?.buffer.addEventListener('webglcontextlost', lost)
      this.pipe?.buffer.addEventListener('webglcontextrestored', restore)
      this.invalidate()
    }
    const release = () => {
      generation++
      decoding = false
      this.pipe?.buffer.removeEventListener('webglcontextlost', lost)
      this.pipe?.buffer.removeEventListener('webglcontextrestored', restore)
      this.pipe?.dispose()
      this.pipe = null
    }
    const restore = () => {
      release()
      load()
    }
    // Keep resources for nearby previews only. Recompute the crop on local
    // scene resize, even when the lens itself has a fixed size.
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(this.invalidate)
    resize?.observe(image)
    let visible = !local || typeof IntersectionObserver === 'undefined'
    const start = () => {
      if (visible) load()
    }
    const observer = visible
      ? null
      : new IntersectionObserver(
          (entries) => {
            visible = entries.some((e) => e.isIntersecting)
            if (visible) load()
            else release()
          },
          { rootMargin: '160px' },
        )
    observer?.observe(image)
    image.addEventListener('load', start)
    if (image.complete) start()
    window.addEventListener('resize', this.invalidate)
    // The top-layer editor scrolls inside a stationary surface. Its children
    // use the parent glass and do not have individual scene samples.
    const scroll = (e: Event) => {
      if (
        e.target instanceof Element &&
        e.target.matches('.pg-dialog:is([data-expandable],[data-form]) > .pg > .pg-panel-body')
      )
        return
      this.invalidate()
    }
    if (!local) window.addEventListener('scroll', scroll, true)
    return () => {
      image.removeEventListener('load', start)
      observer?.disconnect()
      resize?.disconnect()
      this.held = null
      this.press = { position: 0, velocity: 0 }
      stop()
      media.removeEventListener('change', reset)
      window.removeEventListener('resize', this.invalidate)
      window.removeEventListener('scroll', scroll, true)
      cancelAnimationFrame(this.frame)
      this.frame = 0
      this.dirty.clear()
      hide()
      release()
    }
  }
}
