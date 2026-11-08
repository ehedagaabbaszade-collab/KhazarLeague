import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_ORIGIN } from './PublicShell';

/**
 * Pitch3D - Khazar League tactical board.
 * Real perspective projection on a 2D canvas (no extra dependency, on-demand rendering).
 * players / bench: [{ id, name, number, position, x, y }] where x,y are 0-100 pitch percentages
 * (y = 0 is the attacking end, y = 100 the own goal line, nearest to the camera).
 */
const PW = 68, PL = 105;
const VIEWS = {
  tribune: { label: 'Tribuna', yaw: 0, elev: 38 },
  top: { label: 'Üstdən', yaw: 0, elev: 82 },
  corner: { label: 'Künc', yaw: 38, elev: 40 },
};
const C = { lime: '#35B8F5', ink: '#06111D', teal: '#55C8F5', bone: '#F5F8FC' };
const FONT = 'Montserrat, "Segoe UI", system-ui, sans-serif';

/* ---- Team kit generation from the real logo ---- */
const kitCache = new Map();
const hex = (r, g, b) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, sat = 0; if (mx !== mn) { const d = mx - mn; sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, sat, l]; }
function hsl2hex(h, sat, l) { const a = sat * Math.min(l, 1 - l); const f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return hex(f(0) * 255, f(8) * 255, f(4) * 255); }
function tune(h, sat, l) { return hsl2hex(h, Math.min(0.78, Math.max(0.28, sat)), Math.min(0.56, Math.max(0.26, l))); }
const lum = c => { const n = parseInt(c.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
function hashStr(str = '') { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
function buildKit(primary, secondary, name, logo) {
  const field = { body: primary, sleeve: secondary, trim: secondary, num: lum(primary) > 0.52 ? '#0b1020' : '#ffffff' };
  const hues = [150, 12, 45, 200]; const ph = rgb2hsl(...[1, 3, 5].map(i => parseInt(primary.slice(i, i + 2), 16)))[0];
  const gh = hues.reduce((best, h) => { const d = Math.min(Math.abs(h - ph), 360 - Math.abs(h - ph)); return d > best[1] ? [h, d] : best; }, [hues[0], -1])[0];
  const gb = hsl2hex(gh, 0.62, 0.46);
  return { field, gk: { body: gb, sleeve: '#111827', trim: '#111827', num: '#ffffff' }, logo, name };
}
function fallbackKit(name) { const h = hashStr(name) % 360; return buildKit(tune(h, 0.55, 0.38), '#e9edf5', name, null); }
export async function loadKit(team, base) {
  const key = team?.logo_path || team?.name || 'kl'; if (kitCache.has(key)) return kitCache.get(key);
  let kit = fallbackKit(team?.name || 'Khazar League');
  if (team?.logo_path) {
    try {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.src = `${base}${team.logo_path}`; await img.decode();
      const cv = document.createElement('canvas'); cv.width = cv.height = 48; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data; const buckets = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 })); let dark = 0, lightN = 0, tot = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; tot++; const [h, sat, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]); if (l < 0.14) { dark++; continue; } if (l > 0.9) { lightN++; continue; } if (sat < 0.22) continue; const w = sat * (1 - Math.abs(l - 0.5)); const b = buckets[Math.floor(h / 30) % 12]; b.w += w; b.r += d[i] * w; b.g += d[i + 1] * w; b.b += d[i + 2] * w; }
      const ranked = buckets.filter(b => b.w > 0).sort((a, b) => b.w - a.w); const col = b => { const [h, sat, l] = rgb2hsl(b.r / b.w, b.g / b.w, b.b / b.w); return tune(h, sat, l); };
      let primary, secondary;
      if (ranked.length) { primary = col(ranked[0]); secondary = ranked[1] && ranked[1].w > ranked[0].w * 0.28 ? col(ranked[1]) : (lum(primary) > 0.4 ? '#101827' : '#eef1f7'); }
      else { primary = dark > tot * 0.2 ? '#1c2438' : '#2d3b5c'; secondary = '#e6e9f0'; }
      kit = buildKit(primary, secondary, team.name, img);
    } catch { /* keep generated fallback */ }
  }
  kitCache.set(key, kit); return kit;
}

function drawShirt(ctx, ax, bottom, H, k, number, sub, logo, gk) {
  const W = H * 1.06, Hs = H * 0.9, top = bottom - Hs; const X = n => ax + (n - 50) * W / 100, Y = n => top + n * Hs / 92;
  const poly = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); };
  ctx.save(); if (sub) ctx.globalAlpha *= 0.88;
  // sleeves
  [[[26, 13], [5, 30], [13, 47], [26, 39]], [[74, 13], [95, 30], [87, 47], [74, 39]]].forEach(sl => { poly(sl); ctx.fillStyle = k.sleeve; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke(); });
  // torso
  ctx.beginPath(); ctx.moveTo(X(26), Y(13)); ctx.lineTo(X(39), Y(6)); ctx.quadraticCurveTo(X(50), Y(17), X(61), Y(6)); ctx.lineTo(X(74), Y(13)); ctx.lineTo(X(74), Y(92)); ctx.lineTo(X(26), Y(92)); ctx.closePath();
  ctx.fillStyle = k.body; ctx.fill();
  const g = ctx.createLinearGradient(X(26), 0, X(74), 0); g.addColorStop(0, 'rgba(255,255,255,.20)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke();
  // hem band + collar
  ctx.fillStyle = k.trim; ctx.fillRect(X(26), Y(86), X(74) - X(26), Y(92) - Y(86));
  ctx.beginPath(); ctx.moveTo(X(39), Y(6)); ctx.quadraticCurveTo(X(50), Y(17), X(61), Y(6)); ctx.lineWidth = Math.max(2, H * 0.06); ctx.strokeStyle = k.trim; ctx.stroke();
  // crest
  if (logo && H > 34) { const r = H * 0.075, cx = X(36), cy = Y(25); ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip(); ctx.drawImage(logo, cx - r, cy - r, r * 2, r * 2); ctx.restore(); }
  // number
  ctx.fillStyle = k.num; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.max(12, H * 0.4)}px ${FONT}`; ctx.fillText(String(number ?? '·'), X(50), Y(57));
  ctx.restore();
  if (gk) { const tw = H * 0.5, th = H * 0.2, tx = ax - tw / 2, ty = top - th - 2; ctx.fillStyle = C.lime; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(tx, ty, tw, th, 3) : ctx.rect(tx, ty, tw, th); ctx.fill(); ctx.fillStyle = C.ink; ctx.font = `800 ${Math.max(8, H * 0.14)}px ${FONT}`; ctx.fillText('GK', ax, ty + th / 2 + 0.5); }
  return top;
}
const rad = d => d * Math.PI / 180;
const ease = t => 1 - Math.pow(1 - t, 3);

function surname(name = '') { const parts = String(name).trim().split(/\s+/); return (parts.length > 1 ? parts[parts.length - 1] : parts[0] || '').toUpperCase(); }
function canvasOk() { try { return !!document.createElement('canvas').getContext('2d'); } catch { return false; } }

function project(p, cam, view) {
  const vx = p[0] - cam.cx, vy = p[1] - cam.cy, vz = p[2] - cam.cz;
  const x = vx * cam.rx + vz * cam.rz;
  const y = vx * cam.ux + vy * cam.uy + vz * cam.uz;
  const z = vx * cam.fx + vy * cam.fy + vz * cam.fz;
  const k = view.fl / z;
  return [view.ox + x * k, view.oy - y * k, z, k];
}

function makeCamera(yawDeg, elevDeg, dist) {
  const th = rad(yawDeg), ph = rad(elevDeg);
  const cx = dist * Math.cos(ph) * Math.sin(th), cy = dist * Math.sin(ph), cz = -dist * Math.cos(ph) * Math.cos(th);
  const fx = -Math.cos(ph) * Math.sin(th), fy = -Math.sin(ph), fz = Math.cos(ph) * Math.cos(th);
  let rx = fz, rz = -fx; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
  // up = f x r (r has ry = 0)
  const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
  return { cx, cy, cz, fx, fy, fz, rx, rz, ux, uy, uz };
}

function pitchLines() {
  const hw = PW / 2, hl = PL / 2, lines = [];
  lines.push([[-hw, 0, -hl], [hw, 0, -hl], [hw, 0, hl], [-hw, 0, hl], [-hw, 0, -hl]]);
  lines.push([[-hw, 0, 0], [hw, 0, 0]]);
  const circle = (cx, cz, r, a0, a1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r]; });
  lines.push(circle(0, 0, 9.15, 0, Math.PI * 2, 56));
  [-1, 1].forEach(s => {
    const gz = s * hl;
    lines.push([[-20.16, 0, gz], [-20.16, 0, gz - s * 16.5], [20.16, 0, gz - s * 16.5], [20.16, 0, gz]]);
    lines.push([[-9.16, 0, gz], [-9.16, 0, gz - s * 5.5], [9.16, 0, gz - s * 5.5], [9.16, 0, gz]]);
    const spot = gz - s * 11, dz = (16.5 - 11) / 9.15, a = Math.acos(dz);
    lines.push(s < 0 ? circle(0, spot, 9.15, Math.PI / 2 - a, Math.PI / 2 + a, 24).map(p => p) : circle(0, spot, 9.15, -Math.PI / 2 - a, -Math.PI / 2 + a, 24));
  });
  return lines;
}
const LINES = pitchLines();

function syncTargets(s, all) {
  const sub = all.filter(p => p.kind === 'sub');
  all.forEach(p => {
    const x = Number.isFinite(Number(p.x)) && p.x !== null && p.x !== '' ? Number(p.x) : 50;
    const y = Number.isFinite(Number(p.y)) && p.y !== null && p.y !== '' ? Number(p.y) : 50;
    let t = { x: (x / 100 - 0.5) * PW, z: (0.5 - y / 100) * PL };
    if (p.kind === 'sub') { const i = sub.indexOf(p); t = { x: -PW / 2 - 5.5, z: -PL / 2 + 9 + i * 11 }; }
    const cur = s.pos[p.key];
    if (!cur) s.pos[p.key] = { x: p.kind === 'sub' ? t.x : 0, z: p.kind === 'sub' ? t.z : -PL / 2 - 6, tx: t.x, tz: t.z, born: performance.now() };
    else { cur.tx = t.x; cur.tz = t.z; }
  });
  Object.keys(s.pos).forEach(k => { if (!all.find(p => p.key === k)) delete s.pos[k]; });
  s.all = all; s.animating = true;
}

export default function Pitch3D({ players = [], bench = [], formation = '', title = 'Taktiki heyət', loading = false, emptyText = 'Heyət məlumatı hələ təsdiqlənməyib.', playerLink = true, team = null }) {
  const wrapRef = useRef(null), canvasRef = useRef(null), st = useRef(null);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 640 ? 'top' : 'tribune'));
  const [supported] = useState(() => canvasOk());
  const all = useMemo(() => [
    ...players.map((p, i) => ({ ...p, key: p.id ?? `s${i}`, kind: i === 0 || /GK|Qapı/i.test(`${p.position_code || ''} ${p.position || ''}`) ? 'gk' : 'start' })),
    ...bench.map((p, i) => ({ ...p, key: p.id ?? `b${i}`, kind: 'sub', x: 0, y: 0 })),
  ], [players, bench]);
  const selectedPlayer = all.find(p => p.key === selected) || null;

  const request = useCallback(() => { const s = st.current; if (s && !s.raf && s.visible) s.raf = requestAnimationFrame(s.tick); }, []);

  useEffect(() => { const s = st.current; if (!s) return; syncTargets(s, all); request(); }, [all, request]);

  useEffect(() => {
    let live = true;
    Promise.all([loadKit(team, API_ORIGIN), document.fonts?.load ? document.fonts.load('800 16px Montserrat').catch(() => null) : null]).then(([kit]) => { const s = st.current; if (live && s) { s.kit = kit; s.animating = true; request(); } });
    return () => { live = false; };
  }, [team?.logo_path, team?.name, loading, all.length === 0, request]);

  useEffect(() => { const s = st.current; if (!s) return; s.selected = selected; s.animating = true; request(); }, [selected, request]);

  useEffect(() => {
    const s = st.current; if (!s) return; const v = VIEWS[view];
    s.cam.from = { yaw: s.cam.yaw, elev: s.cam.elev }; s.cam.to = { yaw: v.yaw, elev: v.elev }; s.cam.t0 = performance.now(); s.animating = true; request();
  }, [view, request]);

  useEffect(() => {
    if (!supported || loading || !all.length) return undefined;
    const canvas = canvasRef.current, wrap = wrapRef.current; if (!canvas || !wrap) return undefined;
    const ctx = canvas.getContext('2d');
    const s = st.current || (st.current = { pos: {}, all, cam: { yaw: 0, elev: (typeof window !== 'undefined' && window.innerWidth < 640) ? 82 : 38 }, zoom: 1, w: 0, h: 0, dpr: 1, visible: true, raf: 0, animating: true, hits: [], selected: null, hover: null });
    syncTargets(s, all); s.selected = selected;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const r = wrap.getBoundingClientRect(); s.dpr = Math.min(window.devicePixelRatio || 1, 2); s.w = Math.max(280, r.width); s.h = Math.max(300, r.height);
      canvas.width = Math.round(s.w * s.dpr); canvas.height = Math.round(s.h * s.dpr); canvas.style.width = `${s.w}px`; canvas.style.height = `${s.h}px`; s.animating = true; request();
    };

    const draw = now => {
      const { w, h, dpr } = s;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      // backdrop
      let g = ctx.createRadialGradient(w / 2, h * 0.35, 20, w / 2, h * 0.5, Math.max(w, h) * 0.75); g.addColorStop(0, '#10283B'); g.addColorStop(1, '#06111D'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const cam = makeCamera(s.cam.yaw, s.cam.elev, 110);
      // fit
      const base = { fl: 600, ox: 0, oy: 0 };
      const hasBench = s.all.some(p => p.kind === 'sub');
      const ext = [[-PW / 2 - (hasBench ? 11 : 5), 0, -PL / 2 - 7], [PW / 2 + 5, 0, -PL / 2 - 7], [PW / 2 + 5, 0, PL / 2 + 10], [-PW / 2 - (hasBench ? 11 : 5), 0, PL / 2 + 10]].map(p => project(p, cam, base));
      const xs = ext.map(p => p[0]), ys = ext.map(p => p[1]);
      const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
      const sc = Math.min(w * 0.97 / bw, (h - 8) / bh) * s.zoom;
      const view = { fl: 600 * sc, ox: w / 2 - ((Math.max(...xs) + Math.min(...xs)) / 2) * sc, oy: h / 2 - ((Math.max(...ys) + Math.min(...ys)) / 2) * sc };
      const P = (x, y, z) => project([x, y, z], cam, view);
      const poly = (pts, fill, stroke, lw = 1) => { ctx.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1], p[2]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); } };

      // apron + mowing stripes
      const hw = PW / 2, hl = PL / 2;
      poly([[-hw - 5, 0, -hl - 6], [hw + 5, 0, -hl - 6], [hw + 5, 0, hl + 6], [-hw - 5, 0, hl + 6]], '#0c3322');
      const bands = 14, bz = PL / bands;
      for (let i = 0; i < bands; i++) poly([[-hw, 0, -hl + i * bz], [hw, 0, -hl + i * bz], [hw, 0, -hl + (i + 1) * bz], [-hw, 0, -hl + (i + 1) * bz]], i % 2 ? '#1d7a47' : '#228550');
      // light falloff toward the far end
      const f0 = P(0, 0, -hl), f1 = P(0, 0, hl); g = ctx.createLinearGradient(0, f0[1], 0, f1[1]); g.addColorStop(0, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(0,0,0,.30)');
      poly([[-hw, 0, -hl], [hw, 0, -hl], [hw, 0, hl], [-hw, 0, hl]], g);
      LINES.forEach(l => poly(l, null, 'rgba(255,255,255,.92)', Math.max(1.2, view.fl / 330)));
      [[-hl, 0], [hl, 0]].forEach(([gz]) => { const sp = Math.sign(gz); const spot = P(0, 0, gz - sp * 11); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(spot[0], spot[1], Math.max(1.5, view.fl / 330 * 1.6), 0, 7); ctx.fill(); });
      const cs = P(0, 0, 0); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cs[0], cs[1], Math.max(1.5, view.fl / 330 * 1.6), 0, 7); ctx.fill();
      // goals
      [-hl, hl].forEach(gz => { const sp = Math.sign(gz); const d = 2 * sp; const a = [-3.66, 0, gz], b = [3.66, 0, gz], at = [-3.66, 2.44, gz], bt = [3.66, 2.44, gz];
        poly([[-3.66, 0, gz], [-3.66, 2.44, gz], [-3.66, 2.2, gz + d], [-3.66, 0, gz + d]], 'rgba(255,255,255,.08)', 'rgba(255,255,255,.35)', 1);
        poly([[3.66, 0, gz], [3.66, 2.44, gz], [3.66, 2.2, gz + d], [3.66, 0, gz + d]], 'rgba(255,255,255,.08)', 'rgba(255,255,255,.35)', 1);
        poly([[-3.66, 2.44, gz], [3.66, 2.44, gz], [3.66, 2.2, gz + d], [-3.66, 2.2, gz + d]], 'rgba(255,255,255,.12)', 'rgba(255,255,255,.35)', 1);
        poly([a, at, bt, b], null, '#f4f1ea', Math.max(2, view.fl / 200)); });

      // substitutes bench rail
      if (hasBench) { poly([[-hw - 7.5, 0, -12], [-hw - 6.2, 0, -12], [-hw - 6.2, 0, 12], [-hw - 7.5, 0, 12]], 'rgba(6,17,29,.78)', 'rgba(53,184,245,.55)', 1); }

      // figures
      const figs = s.all.map(p => {
        const q = s.pos[p.key]; if (!q) return null;
        const age = reduced ? 1 : Math.min(1, (now - q.born) / 700);
        const gp = P(q.x, 0, q.z); return { p, q, gp, age };
      }).filter(Boolean).sort((a, b) => b.gp[2] - a.gp[2]);
      s.hits = [];
      figs.forEach(({ p, q, gp, age }) => {
        const unit = gp[3]; const sub = p.kind === 'sub';
        const base = Math.max(30, Math.min(68, w * 0.072)); const H = Math.max(base * (sub ? 0.72 : 1), Math.min(base * (sub ? 1 : 1.5), unit * (sub ? 3.2 : 4.4)));
        const sel = s.selected === p.key, hov = s.hover === p.key;
        const lift = sel ? Math.abs(Math.sin(now / 260)) * 5 : 0; const ax = gp[0], ay = gp[1] - lift;
        ctx.globalAlpha = ease(age);
        // ground shadow / selection ring
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(gp[0], gp[1], H * 0.46, H * 0.14, 0, 0, 7); ctx.fill();
        if (sel || hov) { ctx.strokeStyle = sel ? C.lime : 'rgba(255,255,255,.7)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(gp[0], gp[1], H * 0.62, H * 0.2, 0, 0, 7); ctx.stroke(); }
        const kit = s.kit || (s.kit = fallbackKit(team?.name));
        const top = drawShirt(ctx, ax, ay - H * 0.04, H, p.kind === 'gk' ? kit.gk : kit.field, p.number ?? p.jersey_number, sub, kit.logo, p.kind === 'gk');
        const sw = H * 1.06;
        // name plate
        const label = surname(p.name || p.full_name); const fs = Math.max(9, Math.min(12.5, H * 0.21)); ctx.font = `700 ${fs}px ${FONT}`;
        const tw = Math.min(ctx.measureText(label).width, 84), pw = tw + 12, ph = fs + 7, px = ax - pw / 2, py = gp[1] + 4;
        ctx.fillStyle = sel ? C.lime : 'rgba(6,17,29,.88)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px, py, pw, ph, 3) : ctx.rect(px, py, pw, ph); ctx.fill();
        ctx.strokeStyle = sel ? C.lime : 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = sel ? C.ink : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label.length > (w < 520 ? 8 : 11) ? `${label.slice(0, w < 520 ? 7 : 10)}.` : label, ax, py + ph / 2 + 0.5);
        ctx.globalAlpha = 1;
        s.hits.push({ key: p.key, x: ax - sw * 0.6, y: top - 4, w: sw * 1.2, h: H + ph + 12 });
      });
    };

    s.tick = () => {
      s.raf = 0; const now = performance.now(); let moving = false;
      Object.values(s.pos).forEach(q => { const dx = q.tx - q.x, dz = q.tz - q.z; if (Math.abs(dx) + Math.abs(dz) > 0.03) { const k = reduced ? 1 : 0.12; q.x += dx * k; q.z += dz * k; moving = true; } else { q.x = q.tx; q.z = q.tz; } });
      const c = s.cam; if (c.to) { const t = reduced ? 1 : Math.min(1, (now - c.t0) / 650), e = ease(t); c.yaw = c.from.yaw + (c.to.yaw - c.from.yaw) * e; c.elev = c.from.elev + (c.to.elev - c.from.elev) * e; if (t >= 1) c.to = null; else moving = true; }
      const fresh = Object.values(s.pos).some(q => now - q.born < 720);
      draw(now);
      s.animating = moving || fresh;
      if ((s.animating || s.selected) && s.visible && !reduced) s.raf = requestAnimationFrame(s.tick);
    };

    const ro = new ResizeObserver(resize); ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (s.visible) request(); }, { threshold: 0.05 }); io.observe(wrap);

    // interaction
    let drag = null;
    const pt = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const hit = (x, y) => { for (let i = s.hits.length - 1; i >= 0; i--) { const r = s.hits[i]; if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.key; } return null; };
    const down = e => { drag = { x: e.clientX, yaw: s.cam.yaw, moved: false }; canvas.setPointerCapture?.(e.pointerId); };
    const move = e => {
      if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; if (drag.moved) { s.cam.to = null; s.cam.yaw = Math.max(-60, Math.min(60, drag.yaw + dx * 0.25)); s.animating = true; request(); } return; }
      const k = hit(...pt(e)); if (k !== s.hover) { s.hover = k; canvas.style.cursor = k ? 'pointer' : 'grab'; s.animating = true; request(); }
    };
    const up = e => { if (drag && !drag.moved) { const k = hit(...pt(e)); setSelected(prev => (k && prev !== k ? k : null)); } drag = null; };
    const wheel = e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); s.zoom = Math.max(0.8, Math.min(1.8, s.zoom * (e.deltaY < 0 ? 1.08 : 0.93))); request(); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; }); canvas.addEventListener('wheel', wheel, { passive: false });
    resize(); request();
    return () => { ro.disconnect(); io.disconnect(); cancelAnimationFrame(s.raf); s.raf = 0; canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('wheel', wheel); st.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported, loading, all.length === 0]);

  const grouped = useMemo(() => all.filter(p => p.kind !== 'sub'), [all]);
  const subs = all.filter(p => p.kind === 'sub');

  if (loading) return <section className="p3d"><div className="p3d-state" role="status"><i className="p3d-spinner" />Heyət yüklənir…</div></section>;
  if (!all.length) return <section className="p3d"><div className="p3d-state">{emptyText}</div></section>;

  return <section className="p3d" aria-label={title}>
    <header className="p3d-head">
      <div><span className="p3d-eyebrow">Taktiki lövhə</span><h3>{title}</h3></div>
      <div className="p3d-controls">
        {formation && <b className="p3d-formation">{formation}</b>}
        {supported && <div className="p3d-views" role="group" aria-label="Kamera bucağı">{Object.entries(VIEWS).map(([k, v]) => <button type="button" key={k} className={view === k ? 'is-on' : ''} aria-pressed={view === k} onClick={() => setView(k)}>{v.label}</button>)}</div>}
      </div>
    </header>
    <div className="p3d-body"><div className="p3d-main">
    {supported ? <div className="p3d-stage" ref={wrapRef}>
      <canvas ref={canvasRef} role="img" aria-label={`${title}. ${grouped.length} əsas, ${subs.length} ehtiyat oyunçu. Oyunçuya toxunaraq məlumat aç, sürüşdürərək bucağı dəyiş.`} />
      <span className="p3d-hint">Oyunçuya toxun · bucağı sürüşdür</span>
    </div> : <div className="p3d-fallback" role="list">{grouped.map(p => <button role="listitem" type="button" key={p.key} onClick={() => setSelected(p.key)} className={selected === p.key ? 'is-on' : ''}><b>{p.number ?? '·'}</b><span>{p.name || p.full_name}</span><small>{p.position}</small></button>)}</div>}
    </div><aside className="p3d-side"><div className="p3d-info" aria-live="polite">
      {selectedPlayer ? <><b className="p3d-num">{selectedPlayer.number ?? selectedPlayer.jersey_number ?? '·'}</b><div><strong>{selectedPlayer.name || selectedPlayer.full_name}</strong><small>{selectedPlayer.position || 'Mövqe təsdiqlənməyib'}{selectedPlayer.kind === 'sub' ? ' · Ehtiyat' : ''}</small></div>{playerLink && selectedPlayer.id && <Link to={`/players/${selectedPlayer.id}`}>Profilə bax</Link>}</> : <small>Oyunçu seçilməyib. Tablodakı oyunçuya və ya aşağıdakı siyahıya toxun.</small>}
    </div>
    <div className="p3d-roster">
      <div><h4>Əsas heyət <small>{grouped.length}</small></h4><ul>{grouped.map(p => <li key={p.key}><button type="button" className={selected === p.key ? 'is-on' : ''} onClick={() => setSelected(prev => prev === p.key ? null : p.key)}><b>{p.number ?? '·'}</b>{p.name || p.full_name}</button></li>)}</ul></div>
      {!!subs.length && <div><h4>Ehtiyatlar <small>{subs.length}</small></h4><ul>{subs.map(p => <li key={p.key}><button type="button" className={selected === p.key ? 'is-on' : ''} onClick={() => setSelected(prev => prev === p.key ? null : p.key)}><b>{p.number ?? '·'}</b>{p.name || p.full_name}</button></li>)}</ul></div>}
    </div>
    </aside></div>
  </section>;
}
