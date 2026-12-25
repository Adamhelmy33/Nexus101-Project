/* The moving pictures behind each major, drawn on a canvas:
   engineering = a circuit with current, physiotherapy = nerve cells firing,
   pharmacy = drifting molecules. make[major](width, height, base) draws the
   still parts once on `base` and returns { draw(ctx, seconds), tap(x, y) }.
   One loop runs every scene; it stops when none is on screen or the tab is
   hidden, and never starts for visitors who asked for less motion. */
const TAU = Math.PI * 2
const glow = {}
const G = (c) =>
  glow[c] ||
  (glow[c] = (() => {
    const k = document.createElement('canvas')
    k.width = k.height = 64
    const x = k.getContext('2d'),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.18, c)
    g.addColorStop(1, c + '00')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 64)
    return k
  })())
const spot = (c, x, y, r, k, a = 1) => {
  c.globalAlpha = Math.max(0, Math.min(1, a))
  c.drawImage(G(k), x - r, y - r, 2 * r, 2 * r)
  c.globalAlpha = 1
}
const rnd = (s) => () => ((s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) | 0), ((s ^ (s >>> 14)) >>> 0) / 4294967296)
const poly = (p) => {
  const L = [0]
  for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  return {
    p,
    L,
    len: L[L.length - 1],
    at(d) {
      d = Math.max(0, Math.min(this.len, d))
      let i = 1
      while (i < L.length - 1 && L[i] < d) i++
      const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1)
      return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]
    },
  }
}
const make = {
  engineering(W, H, b) {
    const r = rnd(7),
      g = W < 500 ? 34 : 46,
      T = [],
      pads = []
    const n = Math.round(Math.min(34, (W * H) / 15000 + 7))
    for (let k = 0; k < n; k++) {
      let x = Math.round((r() * W) / g) * g,
        y = Math.round((r() * H) / g) * g,
        d = Math.floor(r() * 4) * 2
      const p = [[x, y]]
      for (let j = 0; j < 4 + r() * 3; j++) {
        const a = (d * Math.PI) / 4,
          l = g * (1 + Math.floor(r() * 3))
        x += Math.round(Math.cos(a)) * l
        y += Math.round(Math.sin(a)) * l
        p.push([x, y])
        d = (d + (r() < 0.5 ? 1 : 7)) % 8
      }
      T.push(poly(p))
      pads.push(p[0], p[p.length - 1])
    }
    b.lineJoin = b.lineCap = 'round'
    b.strokeStyle = '#54c1ff'
    b.globalAlpha = 0.3
    b.lineWidth = 2.5
    T.forEach((t) => {
      b.beginPath()
      t.p.forEach((q, i) => (i ? b.lineTo(...q) : b.moveTo(...q)))
      b.stroke()
    })
    b.globalAlpha = 1
    pads.forEach(([x, y]) => {
      b.fillStyle = '#0d2552'
      b.strokeStyle = '#ffd36b'
      b.lineWidth = 3
      b.beginPath()
      b.arc(x, y, 6, 0, TAU)
      b.fill()
      b.stroke()
    })
    const chip = (x, y, w, h, s) => {
      b.fillStyle = '#9fb3d1'
      for (let i = 0; i < 5; i++) {
        const q = y + (h * (i + 0.6)) / 5.2
        b.fillRect(x - 9, q, w + 18, 5)
      }
      b.fillStyle = '#050d1b'
      b.beginPath()
      b.roundRect(x, y, w, h, 6)
      b.fill()
      b.fillStyle = '#1c3357'
      b.fillRect(x + 4, y + 4, w - 8, 5)
      b.fillStyle = '#cfe4ff'
      b.font = '600 14px "DM Sans",sans-serif'
      b.textAlign = 'center'
      b.fillText(s, x + w / 2, y + h / 2 + 6)
    }
    if (W > 340) chip(W * 0.62, H * 0.16, 92, 74, 'NX 101')
    if (W > 800) chip(W * 0.07, H * 0.72, 84, 64, 'Σ f(x)')
    b.strokeStyle = '#ffd36b'
    b.lineWidth = 3
    b.beginPath()
    const zx = W * 0.3,
      zy = H * 0.1 + 8
    b.moveTo(zx - 30, zy)
    b.lineTo(zx - 18, zy)
    for (let i = 0; i < 6; i++) b.lineTo(zx - 14 + i * 7, zy + (i % 2 ? 9 : -9))
    b.lineTo(zx + 28, zy)
    b.lineTo(zx + 44, zy)
    b.stroke()
    const P = T.map((t, i) => ({ t, d: -r() * 500, v: 90 + r() * 90, s: 1 }))
    let flash = []
    return {
      draw(c, dt) {
        for (const p of P) {
          p.d += p.v * dt * p.s
          if (p.d > p.t.len + 60) {
            const e = p.t.at(p.t.len)
            flash.push([...e, 1])
            p.d = -200 - Math.random() * 700
            p.s = 1
          }
          if (p.d > 0)
            for (let k = 0; k < 7; k++) {
              const d = p.d - k * 8
              if (d > 0 && d < p.t.len) {
                const [x, y] = p.t.at(d)
                spot(c, x, y, (13 - k * 1.3) * (p.s > 1 ? 1.4 : 1), k ? '#54c1ff' : '#ffd36b', 1 - k * 0.13)
              }
            }
        }
        flash = flash.filter((f) => (f[2] -= dt * 1.6) > 0)
        flash.forEach((f) => spot(c, f[0], f[1], 30, '#ffd36b', f[2]))
      },
      tap(x, y) {
        ;[...P]
          .sort((a, b) => Math.hypot(a.t.p[0][0] - x, a.t.p[0][1] - y) - Math.hypot(b.t.p[0][0] - x, b.t.p[0][1] - y))
          .slice(0, 9)
          .forEach((p, i) => {
            p.d = -i * 14
            p.s = 3
          })
      },
    }
  },
  physiotherapy(W, H, b, ms) {
    const r = rnd(ms ? 5 : 11),
      N = []
    const n = ms ? 1 : W < 520 ? (H > 380 ? 3 : 2) : H < 300 ? 2 : 4
    for (let k = 0; k < n; k++) {
      const flip = !ms && k % 2,
        y0 = ms ? H * 0.5 : (H * (k + 0.5)) / n + (r() - 0.5) * 20,
        R = ms ? Math.min(30, H * 0.13) : Math.min(24, W * 0.05) * (0.8 + r() * 0.4),
        x0 = ms ? W * 0.16 : flip ? W * (0.95 - r() * 0.1) : W * (0.05 + r() * 0.1),
        x1 = ms ? W * 0.86 : flip ? W * 0.12 : W * 0.88,
        am = (ms ? 0.16 : 0.13) * H * (r() < 0.5 ? -1 : 1)
      const pts = []
      for (let i = 0; i <= 60; i++) {
        const f = i / 60
        pts.push([x0 + (x1 - x0) * f, y0 + Math.sin(f * Math.PI * 1.7) * am * Math.min(1, f * 3)])
      }
      const A = poly(pts)
      const den = (x, y, a, l, w, g) => {
        const x2 = x + Math.cos(a) * l,
          y2 = y + Math.sin(a) * l
        b.lineWidth = w
        b.beginPath()
        b.moveTo(x, y)
        b.quadraticCurveTo(x + Math.cos(a + 0.4) * l * 0.5, y + Math.sin(a + 0.4) * l * 0.5, x2, y2)
        b.stroke()
        if (g) for (const s of [-0.5, 0.45]) den(x2, y2, a + s + (r() - 0.5) * 0.3, l * 0.66, w * 0.62, g - 1)
      }
      b.lineCap = 'round'
      b.strokeStyle = '#c9566a'
      const back = x1 > x0 ? Math.PI : 0
      for (let i = 0; i < 6; i++) den(x0, y0, back + (i - 2.5) * 0.55, R * 1.7, R * 0.26, 2)
      b.lineWidth = R * 0.24
      b.beginPath()
      A.p.forEach((q, i) => (i ? b.lineTo(...q) : b.moveTo(...q)))
      b.stroke()
      const e = A.at(A.len),
        dir = x1 > x0 ? 0 : Math.PI,
        ends = []
      for (let i = -2; i < 3; i++) {
        den(e[0], e[1], dir + i * 0.38, R * 1.5, R * 0.15, 0)
        ends.push([e[0] + Math.cos(dir + i * 0.38) * R * 1.5, e[1] + Math.sin(dir + i * 0.38) * R * 1.5])
      }
      b.fillStyle = '#ffd9a8'
      ends.forEach((q) => {
        b.beginPath()
        b.arc(...q, R * 0.17, 0, TAU)
        b.fill()
      })
      const s0 = R * 2,
        seg = ms ? (A.len - s0 * 1.2) / 7 : R * 2.9,
        nodes = []
      for (let d = s0, i = 0; d + seg <= A.len + 2; d += seg, i++) {
        const bad = ms && (i === 3 || i === 4)
        nodes.push([d - R * 0.1, bad])
        const u = A.at(d + R * 0.35),
          v = A.at(d + seg - R * 0.35),
          m = A.at(d + seg / 2)
        b.lineWidth = R * 0.95
        b.strokeStyle = '#e9a06c'
        b.setLineDash(bad ? [3, R * 1.25] : [])
        b.beginPath()
        b.moveTo(...u)
        b.quadraticCurveTo(2 * m[0] - (u[0] + v[0]) / 2, 2 * m[1] - (u[1] + v[1]) / 2, ...v)
        b.stroke()
        if (!bad) {
          b.lineWidth = R * 0.42
          b.strokeStyle = '#ffd9a8'
          b.save()
          b.translate(0, -R * 0.16)
          b.stroke()
          b.restore()
        }
        b.setLineDash([])
      }
      b.fillStyle = '#ff8c9a'
      b.beginPath()
      b.arc(x0, y0, R, 0, TAU)
      b.fill()
      b.fillStyle = '#ffb9c1'
      b.beginPath()
      b.arc(x0 - R * 0.2, y0 - R * 0.25, R * 0.62, 0, TAU)
      b.fill()
      b.fillStyle = '#8b2140'
      b.beginPath()
      b.arc(x0, y0, R * 0.34, 0, TAU)
      b.fill()
      N.push({ A, R, x0, y0, nodes, ends, t: -r() * 3 - k * 0.5 })
    }
    return {
      draw(c, dt) {
        for (const q of N) {
          q.t += dt
          if (q.t < 0) continue
          if (q.t < 0.35) spot(c, q.x0, q.y0, q.R * (2 + q.t * 5), '#ffd9a8', 1 - q.t * 2)
          let t = q.t - 0.2,
            done = true
          for (let i = 0; i < q.nodes.length; i++) {
            const st = q.nodes[i][1] ? 0.75 : 0.15
            if (t < st) {
              if (t > 0) {
                const f = t / st,
                  d0 = q.nodes[i][0],
                  d1 = (q.nodes[i + 1] || [q.A.len])[0],
                  k = q.nodes[i][1] ? f : f * f * (3 - 2 * f),
                  [x, y] = q.A.at(d0 + (d1 - d0) * k),
                  w = q.nodes[i][1] ? 0.5 + 0.3 * Math.sin(f * 40) : 1
                spot(c, x, y, q.R * 2.1 * w, '#ffffff', w)
                spot(c, ...q.A.at(d0), q.R * 1.7, '#ff8c9a', 1 - f)
              }
              done = false
              break
            }
            t -= st
          }
          if (done) {
            if (t < 0.6)
              q.ends.forEach((e, i) => {
                spot(c, ...e, q.R * (0.6 + t * 2), '#ffd36b', 1 - t * 1.6)
              })
            else q.t = -0.8 - Math.random() * (ms ? 0.3 : 2.4)
          }
        }
      },
      tap(x, y) {
        ;[...N]
          .sort((a, b) => Math.abs(a.y0 - y) - Math.abs(b.y0 - y))
          .slice(0, 2)
          .forEach((q, i) => (q.t = -i * 0.15))
      },
    }
  },
  pharmacy(W, H, b) {
    const r = rnd(3),
      hex = (cx, cy) => [0, 1, 2, 3, 4, 5].map((i) => [cx + Math.sin((i * TAU) / 6), cy - Math.cos((i * TAU) / 6)]),
      ring = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 0],
      ]
    const K = [
      {
        a: [...hex(0, 0), [1.73, -1], [2.6, -0.5], [1.73, -2], [0.87, 1.5], [0.87, 2.5], [1.73, 3], [0, 3]],
        b: [...ring, [1, 6], [6, 7], [6, 8], [2, 9], [9, 10], [10, 11], [10, 12]],
        o: [7, 8, 9, 11],
      },
      {
        a: [...hex(0, 0), [1.8, -0.85], [2.45, 0.05], [1.8, 0.9], [0, -2], [-1.73, 1], [0, 2], [2.3, -1.8]],
        b: [...ring, [1, 6], [6, 7], [7, 8], [8, 2], [0, 9], [4, 10], [3, 11], [6, 12]],
        o: [9, 10],
        n: [3, 5, 6, 8],
      },
      {
        a: [
          [0, 0],
          [-0.8, 0.6],
          [0.8, 0.6],
        ],
        b: [
          [0, 1],
          [0, 2],
        ],
        o: [0],
        h: [1, 2],
      },
      {
        a: [
          [0, 0],
          [1, -0.5],
          [2, 0],
          [2.8, -0.5],
        ],
        b: [
          [0, 1],
          [1, 2],
          [2, 3],
        ],
        o: [2],
        h: [3],
      },
    ]
    K.forEach((k) => {
      const mx = k.a.reduce((s, a) => s + a[0], 0) / k.a.length,
        my = k.a.reduce((s, a) => s + a[1], 0) / k.a.length
      k.a = k.a.map((a) => [a[0] - mx, a[1] - my])
    })
    const n = Math.round(Math.min(11, 4 + (W * H) / 70000)),
      B = []
    for (let i = 0; i < n; i++) {
      const s = (W < 500 ? 17 : 23) * (0.7 + r() * 0.7)
      B.push({
        k: K[i % 4],
        s,
        R: s * (i % 4 < 2 ? 2.7 : 1.4),
        x: W * ((i + 0.5) / n),
        y: H * r(),
        vx: (r() - 0.5) * 26,
        vy: (r() - 0.5) * 26,
        a: r() * TAU,
        w: (r() - 0.5) * 0.5,
        h: 0,
      })
    }
    const U = [...Array(16)].map(() => [r() * W, r() * H, 2 + r() * 5, 12 + r() * 22])
    return {
      draw(c, dt) {
        c.strokeStyle = '#46dcb866'
        c.lineWidth = 1.5
        for (const u of U) {
          u[1] -= u[3] * dt
          if (u[1] < -10) {
            u[1] = H + 10
            u[0] = Math.random() * W
          }
          c.beginPath()
          c.arc(u[0] + Math.sin(u[1] * 0.03) * 8, u[1], u[2], 0, TAU)
          c.stroke()
        }
        for (const q of B) {
          q.x += q.vx * dt
          q.y += q.vy * dt
          q.a += q.w * dt
          const f = 1 - dt * 0.7
          if (Math.hypot(q.vx, q.vy) > 24) {
            q.vx *= f
            q.vy *= f
          }
          if (Math.abs(q.w) > 0.4) q.w *= f
          q.h = Math.max(0, q.h - dt)
          if (q.x < q.R * 0.5) q.vx = Math.abs(q.vx)
          if (q.x > W - q.R * 0.5) q.vx = -Math.abs(q.vx)
          if (q.y < q.R * 0.5) q.vy = Math.abs(q.vy)
          if (q.y > H - q.R * 0.5) q.vy = -Math.abs(q.vy)
          const C = Math.cos(q.a),
            Z = Math.sin(q.a),
            s = q.s * (1 + Math.sin(q.h * 18) * q.h * 0.16),
            P = q.k.a.map(([x, y]) => [q.x + (x * C - y * Z) * s, q.y + (x * Z + y * C) * s])
          if (q.h) spot(c, q.x, q.y, q.R * 1.7, '#46dcb8', q.h * 0.7)
          c.strokeStyle = '#cfeee6'
          c.lineWidth = s * 0.17
          c.beginPath()
          for (const [i, j] of q.k.b) {
            c.moveTo(...P[i])
            c.lineTo(...P[j])
          }
          c.stroke()
          P.forEach((p, i) => {
            const o = q.k.o?.includes(i),
              N = q.k.n?.includes(i),
              h = q.k.h?.includes(i),
              R = s * (h ? 0.24 : 0.36)
            c.fillStyle = o ? '#ff7a6b' : N ? '#6ea8ff' : h ? '#fff' : '#17a589'
            c.beginPath()
            c.arc(p[0], p[1], R, 0, TAU)
            c.fill()
            c.fillStyle = '#fff6'
            c.beginPath()
            c.arc(p[0] - R * 0.3, p[1] - R * 0.35, R * 0.35, 0, TAU)
            c.fill()
          })
        }
      },
      tap(x, y) {
        for (const q of B) {
          const dx = q.x - x,
            dy = q.y - y,
            d = Math.hypot(dx, dy) || 1
          if (d < 260) {
            const f = (260 - d) * 1.5
            q.vx += (dx / d) * f
            q.vy += (dy / d) * f
            q.w += (dx > 0 ? 1 : -1) * 3
            q.h = 1
          }
        }
      },
    }
  },
}

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const running = new Set()
let raf = 0
let last = 0

function frame(s, dt) {
  const c = s.ctx
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.drawImage(s.base, 0, 0)
  c.setTransform(s.d, 0, 0, s.d, 0, 0)
  s.fx.draw(c, dt)
  s.rings = s.rings.filter((q) => (q[2] += dt) < 0.7)
  c.lineWidth = 3
  c.strokeStyle = '#fff'
  for (const [x, y, t] of s.rings) {
    c.globalAlpha = 1 - t / 0.7
    c.beginPath()
    c.arc(x, y, t * 110, 0, TAU)
    c.stroke()
  }
  c.globalAlpha = 1
}

function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000)
  last = t
  for (const s of running) frame(s, dt)
  raf = running.size && !document.hidden ? requestAnimationFrame(loop) : 0
}
function wake() {
  if (raf || !running.size || calm()) return
  last = performance.now()
  raf = requestAnimationFrame(loop)
}
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake()
  })

/* Runs one major's scene on a canvas. Returns { tap, stop }. */
export function startScene(canvas, major) {
  if (!make[major]) return { tap() {}, stop() {} }
  const s = { ctx: canvas.getContext('2d'), rings: [], seen: false }
  const build = () => {
    const W = canvas.clientWidth,
      H = canvas.clientHeight
    // Phones change the height a little while scrolling (address bar): keep the picture then.
    if (!W || !H || (s.W === W && Math.abs(s.H - H) < 90)) return
    const d = Math.min(devicePixelRatio || 1, 1.75)
    canvas.width = W * d
    canvas.height = H * d
    const base = document.createElement('canvas')
    base.width = canvas.width
    base.height = canvas.height
    const b = base.getContext('2d')
    b.scale(d, d)
    Object.assign(s, { W, H, d, base })
    s.fx = make[major](W, H, b)
    frame(s, calm() ? 1.2 : 0)
    if (s.seen) {
      running.add(s)
      wake()
    }
  }
  const size = new ResizeObserver(build)
  const view = new IntersectionObserver(([e]) => {
    s.seen = e.isIntersecting
    if (s.seen && s.fx) {
      running.add(s)
      wake()
    } else running.delete(s)
  })
  size.observe(canvas)
  view.observe(canvas)
  build()
  return {
    tap(x, y) {
      if (!s.fx || calm()) return
      s.fx.tap(x, y)
      s.rings.push([x, y, 0])
    },
    stop() {
      running.delete(s)
      size.disconnect()
      view.disconnect()
    },
  }
}
