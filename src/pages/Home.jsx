import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { useApiData } from '../lib/hooks.js';
import { gradientFor } from '../lib/format.js';
import { film } from '../lib/filmState.js';
import useTitle from '../lib/useTitle.js';
import { Magnetic } from '../components/motion.jsx';

// Home is a film. One pinned stage, one scroll timeline (0 to 1), six chapters. Scroll plays it, the
// scrubber seeks it, the play button auto-plays it.
const CH = [['Intro', 0, 0.15], ['Pakistan', 0.15, 0.31], ['The world', 0.31, 0.47], ['Your lane', 0.47, 0.63], ['Stylist', 0.63, 0.8], ['Step out', 0.8, 1]];
const SECONDS = 72;
const tc = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const CHAT = [['u', 'Wedding on Saturday. Under 300. It might rain.'], ['a', 'Tonal and sharp. Waterproof loafers, one statement jacket, nothing precious. 16°C by evening.'], ['u', 'Show me the jacket.']];

const lin = (v, i, o) => { if (v <= i[0]) return o[0]; for (let k = 1; k < i.length; k++) if (v <= i[k]) return o[k - 1] + ((o[k] - o[k - 1]) * (v - i[k - 1])) / (i[k] - i[k - 1] || 1); return o[o.length - 1]; };

// Opacity is computed in JS (not left to the browser's native scroll timelines) so every scene reliably hits 0 and 1.
function Scene({ p, a, b, last = false, children }) {
  const ins = last ? [a, a + 0.025] : a === 0 ? [0, b - 0.025, b] : [a, a + 0.025, b - 0.025, b];
  const outs = last ? [0, 1] : a === 0 ? [1, 1, 0] : [0, 1, 1, 0];
  const op = useTransform(p, v => lin(v, ins, outs));
  const pe = useTransform(op, v => (v > 0.5 ? 'auto' : 'none'));
  return <motion.section className="scene" style={{ opacity: op, pointerEvents: pe }}>{children}</motion.section>;
}

// Kinetic line: slides up out of a mask when its chapter starts, and out the top when it ends.
function K({ p, a, b, i = 0, last = false, first = false, ready = true, children, className = '' }) {
  const o = i * 0.006;
  const y = useTransform(p, first ? [0, b - 0.04, b - 0.012] : last ? [a + o, a + 0.035 + o, 1] : [a + o, a + 0.04 + o, b - 0.04, b - 0.012],
    first ? ['0%', '0%', '-115%'] : last ? ['115%', '0%', '0%'] : ['115%', '0%', '0%', '-115%']);
  return (
    <span className={`k ${className}`}>
      <motion.span style={{ display: 'block' }} initial={first ? { y: '115%' } : false} animate={first ? { y: ready ? '0%' : '115%' } : undefined} transition={{ duration: 1.1, delay: 0.1 + i * 0.12, ease: [0.2, 0.7, 0.2, 1] }}>
        <motion.span style={{ y, display: 'block' }}>{children}</motion.span>
      </motion.span>
    </span>
  );
}

function Photo({ src, alt }) {
  const [bad, setBad] = useState(!src);
  return bad
    ? <div className="shot-fb" style={{ background: gradientFor(alt || 'atelier') }} />
    : <img src={src} alt={alt || ''} referrerPolicy="no-referrer" onError={() => setBad(true)} draggable={false} />;
}

function Shot({ p, a, b, photo, x, y, w, speed = 1, delay = 0, tilt = 0 }) {
  const yy = useTransform(p, [a, b], [`${48 * speed}vh`, `${-48 * speed}vh`]);
  const clip = useTransform(p, [a + delay, a + 0.05 + delay], ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)']);
  const sc = useTransform(p, [a, b], [1.18, 1]);
  return (
    <motion.figure className="shot" style={{ left: x, top: y, width: w, y: yy, clipPath: clip, rotate: tilt }}>
      <motion.div style={{ scale: sc, width: '100%', height: '100%' }}><Photo src={photo?.src} alt={photo?.alt} /></motion.div>
    </motion.figure>
  );
}

function Reel({ p, items }) {
  const n = items.length;
  const local = useTransform(p, [0.5, 0.6], [0, 1], { clamp: true });
  const y = useTransform(local, v => `${(1 - v * (n - 1)) * 1.04}em`);
  const [idx, setIdx] = useState(0);
  useMotionValueEvent(local, 'change', v => setIdx(Math.round(v * (n - 1))));
  const cur = items[idx];
  return (
    <>
      <div className="reel" aria-hidden="true"><motion.div style={{ y }}>{items.map((a, i) => <div key={a.id} className={i === idx ? 'on' : ''}>{a.name}</div>)}</motion.div></div>
      <Link to={`/shop?style=${cur.id}`} className="reel-link" data-cursor>{cur.emoji} Shop {cur.name} <ArrowRight size={18} /></Link>
    </>
  );
}

export default function Home() {
  useTitle('Atelier: a film about what you wear');
  const ed = useApiData('/editorial'), stats = useApiData('/stats'), arch = useApiData('/archetypes');
  const photos = ed.data?.photos || [], styles = arch.data?.archetypes || [];
  const ph = i => (photos.length ? photos[i % photos.length] : null);
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const hintOp = useTransform(p, [0, 0.03], [0.6, 0]);
  const [ready, setReady] = useState(false), [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(false), [sec, setSec] = useState(0), [chap, setChap] = useState(0);

  useEffect(() => { document.body.classList.add('is-film'); return () => document.body.classList.remove('is-film'); }, []);
  useEffect(() => {
    if (ready) { document.documentElement.style.overflow = ''; return undefined; }
    document.documentElement.style.overflow = 'hidden';
    const t0 = performance.now(); let raf;
    const tick = now => { const v = Math.min(100, Math.round(((now - t0) / 1600) * 100)); setCount(v); if (v < 100) raf = requestAnimationFrame(tick); else setTimeout(() => setReady(true), 250); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready]);
  useMotionValueEvent(p, 'change', v => {
    film.p = v; setSec(Math.round(v * SECONDS));
    setChap(CH.findIndex(([, a, b]) => v >= a && v < b) === -1 ? CH.length - 1 : CH.findIndex(([, a, b]) => v >= a && v < b));
  });
  useEffect(() => { film.p = 0; return () => { film.p = 0; }; }, []);

  const range = () => { const el = ref.current; return { top: el.getBoundingClientRect().top + window.scrollY, max: el.offsetHeight - window.innerHeight }; };
  const goto = useCallback(y => { const l = window.__lenis; if (l) l.scrollTo(y, { immediate: true }); else window.scrollTo(0, y); }, []);
  const seek = f => { const { top, max } = range(); goto(top + Math.max(0, Math.min(1, f)) * max); };
  useEffect(() => {
    if (!playing) return undefined;
    const stop = () => setPlaying(false);
    ['wheel', 'touchstart', 'keydown'].forEach(e => window.addEventListener(e, stop, { passive: true, once: true }));
    let raf, last = performance.now();
    const tick = now => {
      const { top, max } = range(); const y = window.scrollY + ((max / SECONDS) * (now - last)) / 1000; last = now;
      if (y >= top + max - 1) { goto(top + max); setPlaying(false); return; }
      goto(y); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ['wheel', 'touchstart', 'keydown'].forEach(e => window.removeEventListener(e, stop)); };
  }, [playing, goto]);
  const scrub = e => {
    const bar = e.currentTarget, set = ev => { const r = bar.getBoundingClientRect(); seek((ev.clientX - r.left) / r.width); };
    setPlaying(false); set(e);
    const mv = ev => set(ev), up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  const brands = stats.data?.brands || 200;

  return (
    <>
      <AnimatePresence>
        {!ready && (
          <motion.div className="intro" exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}>
            <span className="intro-word">ATELIER</span><span className="intro-count">{String(count).padStart(3, '0')}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="film" ref={ref}>
        <div className="film-stage">
          {/* 1 intro */}
          <Scene p={p} a={0} b={0.15}>
            <p className="kicker">A film about what you wear</p>
            <h1 className="fm" aria-label="Atelier"><K p={p} a={0} b={0.15} first ready={ready}>ATELIER</K></h1>
            <p className="fm-sub">Streetwear from Pakistan and the world, styled by an AI that never asks the same question twice.</p>
          </Scene>
          {/* 2 Pakistan */}
          <Scene p={p} a={0.15} b={0.31}>
            <Shot p={p} a={0.15} b={0.31} photo={ph(0)} x="46vw" y="6vh" w="26vw" speed={0.7} />
            <Shot p={p} a={0.15} b={0.31} photo={ph(1)} x="74vw" y="26vh" w="20vw" speed={1.15} delay={0.02} />
            <Shot p={p} a={0.15} b={0.31} photo={ph(2)} x="30vw" y="44vh" w="15vw" speed={1.5} delay={0.035} />
            <p className="kicker">Chapter 01</p>
            <h2 className="fm"><K p={p} a={0.15} b={0.31}>Pakistan.</K></h2>
            <p className="fm-sub">Local labels, finally easy to find.</p>
          </Scene>
          {/* 3 world */}
          <Scene p={p} a={0.31} b={0.47}>
            <Shot p={p} a={0.31} b={0.47} photo={ph(3)} x="8vw" y="8vh" w="30vw" speed={0.8} />
            <Shot p={p} a={0.31} b={0.47} photo={ph(4)} x="58vw" y="12vh" w="22vw" speed={1.2} delay={0.02} />
            <Shot p={p} a={0.31} b={0.47} photo={ph(5)} x="80vw" y="48vh" w="14vw" speed={1.6} delay={0.035} />
            <p className="kicker">Chapter 02</p>
            <h2 className="fm"><K p={p} a={0.31} b={0.47}>The world.</K></h2>
            <p className="fm-sub">{brands}+ brands in one feed, priced in your currency.</p>
          </Scene>
          {/* 4 lanes */}
          <Scene p={p} a={0.47} b={0.63}>
            <p className="kicker">Chapter 03</p>
            <h2 className="fm sm"><K p={p} a={0.47} b={0.63}>Your lane.</K></h2>
            {styles.length > 0 && <Reel p={p} items={styles} />}
          </Scene>
          {/* 5 stylist */}
          <Scene p={p} a={0.63} b={0.8}>
            <p className="kicker">Chapter 04</p>
            <h2 className="fm sm"><K p={p} a={0.63} b={0.8}>Just ask.</K></h2>
            <div className="chat">{CHAT.map(([w, t], i) => <ChatLine key={i} p={p} at={0.665 + i * 0.03} who={w}>{t}</ChatLine>)}</div>
          </Scene>
          {/* 6 close */}
          <Scene p={p} a={0.8} b={1} last>
            <p className="kicker">Chapter 05</p>
            <h2 className="fm"><K p={p} a={0.8} b={1} last>Step out.</K></h2>
            <div className="cta-row">
              <Magnetic><Link to="/quiz" className="btn btn-gold big" data-cursor>Take the fit check <ArrowRight size={18} /></Link></Magnetic>
              <Magnetic><Link to="/shop" className="btn btn-ghost-film big" data-cursor>Shop the drop</Link></Magnetic>
            </div>
          </Scene>

          <div className="film-grain" aria-hidden="true" /><div className="film-vig" aria-hidden="true" />
          <div className="player">
            <button className="pl-btn" onClick={() => setPlaying(v => !v)} aria-label={playing ? 'Pause film' : 'Play film'}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
            <span className="pl-time">{tc(sec)} / {tc(SECONDS)}</span>
            <div className="pl-bar" onPointerDown={scrub} role="slider" aria-label="Film position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(sec / SECONDS * 100)}>
              <motion.i className="pl-fill" style={{ scaleX: p }} />
              {CH.slice(1).map(([n, a]) => <b key={n} style={{ left: `${a * 100}%` }} />)}
            </div>
            <span className="pl-chap">{CH[chap][0]}</span>
          </div>
          <motion.p className="scroll-hint" style={{ opacity: hintOp }}>Scroll to play</motion.p>
        </div>
      </div>
    </>
  );
}

function ChatLine({ p, at, who, children }) {
  const o = useTransform(p, [at, at + 0.012], [0, 1]), y = useTransform(p, [at, at + 0.012], [24, 0]);
  return <motion.div className={`msg ${who}`} style={{ opacity: o, y }}>{children}</motion.div>;
}
