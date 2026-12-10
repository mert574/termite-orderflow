import { quantile, type Heatmap } from './heatmap.ts'

export interface ChartOptions {
  background?: [r: number, g: number, b: number]
  // Quantile of non-empty cells that maps to full color.
  colorQuantile?: number
  // Curve applied to size before coloring. Lower values show thinner levels.
  gamma?: number
}

export interface Chart {
  readonly canvas: HTMLCanvasElement
  setHeatmap(heatmap: Heatmap): void
  destroy(): void
}

const QUAD_VS = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`

// Size relative to u_full, curved by u_gamma (below 1 lifts thin levels),
// then a dark to bright ramp: navy, blue, cyan, yellow, white.
const HEATMAP_FS = `#version 300 es
precision highp float;
uniform sampler2D u_grid;
uniform float u_full;
uniform float u_gamma;
uniform vec3 u_background;
in vec2 v_uv;
out vec4 color;
vec3 ramp(float t) {
  vec3 c0 = vec3(0.04, 0.06, 0.20);
  vec3 c1 = vec3(0.10, 0.30, 0.80);
  vec3 c2 = vec3(0.10, 0.80, 0.90);
  vec3 c3 = vec3(1.00, 0.90, 0.20);
  vec3 c4 = vec3(1.00, 1.00, 1.00);
  if (t < 0.25) return mix(c0, c1, t / 0.25);
  if (t < 0.50) return mix(c1, c2, (t - 0.25) / 0.25);
  if (t < 0.75) return mix(c2, c3, (t - 0.50) / 0.25);
  return mix(c3, c4, (t - 0.75) / 0.25);
}
void main() {
  float v = texture(u_grid, v_uv).r;
  if (v <= 0.0) { color = vec4(u_background, 1.0); return; }
  float t = pow(clamp(v / u_full, 0.0, 1.0), u_gamma);
  color = vec4(ramp(t), 1.0);
}`

// x is a column index, y a price row. u_size is (cols, rows).
const LINE_VS = `#version 300 es
in vec2 a_point;
uniform vec2 u_size;
void main() {
  gl_Position = vec4(a_point / u_size * 2.0 - 1.0, 0.0, 1.0);
}`

const LINE_FS = `#version 300 es
precision highp float;
uniform vec3 u_color;
out vec4 color;
void main() { color = vec4(u_color, 1.0); }`

const BID_COLOR: [number, number, number] = [0.2, 0.9, 0.4]
const ASK_COLOR: [number, number, number] = [1.0, 0.3, 0.3]

export function createChart(container: HTMLElement, options: ChartOptions = {}): Chart {
  const background = options.background ?? [0.02, 0.02, 0.05]
  const colorQuantile = options.colorQuantile ?? 0.995
  const gamma = options.gamma ?? 0.6

  const canvas = document.createElement('canvas')
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  container.appendChild(canvas)

  const context = canvas.getContext('webgl2', { antialias: true })
  if (!context) {
    canvas.remove()
    throw new Error('WebGL2 is not available in this browser')
  }
  const gl: WebGL2RenderingContext = context

  const heatmapProgram = program(gl, QUAD_VS, HEATMAP_FS)
  const lineProgram = program(gl, LINE_VS, LINE_FS)

  const quad = gl.createVertexArray()
  gl.bindVertexArray(quad)
  const quadBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const posLoc = gl.getAttribLocation(heatmapProgram, 'a_pos')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  const lines = gl.createVertexArray()
  gl.bindVertexArray(lines)
  const lineBuffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
  const pointLoc = gl.getAttribLocation(lineProgram, 'a_point')
  gl.enableVertexAttribArray(pointLoc)
  gl.vertexAttribPointer(pointLoc, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)

  const texture = gl.createTexture()
  let current: { heatmap: Heatmap; full: number } | undefined
  let frame = 0

  function draw(): void {
    frame = 0
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(background[0], background[1], background[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (!current) return
    const { heatmap, full } = current

    gl.useProgram(heatmapProgram)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(gl.getUniformLocation(heatmapProgram, 'u_grid'), 0)
    gl.uniform1f(gl.getUniformLocation(heatmapProgram, 'u_full'), full)
    gl.uniform1f(gl.getUniformLocation(heatmapProgram, 'u_gamma'), gamma)
    gl.uniform3fv(gl.getUniformLocation(heatmapProgram, 'u_background'), background)
    gl.bindVertexArray(quad)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

    gl.useProgram(lineProgram)
    gl.uniform2f(gl.getUniformLocation(lineProgram, 'u_size'), heatmap.cols, heatmap.rows)
    gl.bindVertexArray(lines)
    gl.uniform3fv(gl.getUniformLocation(lineProgram, 'u_color'), BID_COLOR)
    gl.drawArrays(gl.LINE_STRIP, 0, heatmap.cols)
    gl.uniform3fv(gl.getUniformLocation(lineProgram, 'u_color'), ASK_COLOR)
    gl.drawArrays(gl.LINE_STRIP, heatmap.cols, heatmap.cols)
    gl.bindVertexArray(null)
  }

  function requestDraw(): void {
    if (frame === 0) frame = requestAnimationFrame(draw)
  }

  const observer = new ResizeObserver(() => {
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr))
    requestDraw()
  })
  observer.observe(canvas)

  return {
    canvas,
    setHeatmap(heatmap) {
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
      if (heatmap.cols > max || heatmap.rows > max) {
        throw new Error(`heatmap is ${heatmap.cols}x${heatmap.rows}, this GPU allows ${max} per side`)
      }
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, heatmap.cols, heatmap.rows, 0, gl.RED, gl.FLOAT, heatmap.grid)
      // R32F can't be filtered linearly in WebGL2 without an extension.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

      // Bid line points first, then ask line points. Points sit in the middle
      // of their column. An empty side keeps the last known price.
      const points = new Float32Array(heatmap.cols * 4)
      linePoints(heatmap, heatmap.bestBid, points, 0)
      linePoints(heatmap, heatmap.bestAsk, points, heatmap.cols * 2)
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)

      current = { heatmap, full: quantile(heatmap.grid, colorQuantile) }
      requestDraw()
    },
    destroy() {
      observer.disconnect()
      if (frame !== 0) cancelAnimationFrame(frame)
      gl.deleteTexture(texture)
      gl.deleteBuffer(quadBuffer)
      gl.deleteBuffer(lineBuffer)
      gl.deleteVertexArray(quad)
      gl.deleteVertexArray(lines)
      gl.deleteProgram(heatmapProgram)
      gl.deleteProgram(lineProgram)
      canvas.remove()
    },
  }
}

function linePoints(heatmap: Heatmap, prices: Float32Array, out: Float32Array, offset: number): void {
  let last = NaN
  for (let col = 0; col < heatmap.cols; col++) {
    const price = prices[col]!
    if (Number.isFinite(price)) last = price
    // The line runs through the middle of the price row it is in.
    out[offset + col * 2] = col + 0.5
    out[offset + col * 2 + 1] = (last - heatmap.priceMin) / heatmap.rowTicks + 0.5
  }
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const p = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('could not create a shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`shader failed: ${gl.getShaderInfoLog(shader)}`)
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`program failed: ${gl.getProgramInfoLog(p)}`)
  return p
}
