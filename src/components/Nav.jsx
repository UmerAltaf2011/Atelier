import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LocateFixed, Radio, Search } from 'lucide-react';
import { useApp } from '../store.jsx';
import { api } from '../lib/api.js';
import { useDebounced } from '../lib/hooks.js';
import { flag } from '../lib/format.js';

const LINKS = [
  ['/shop', 'Discover'], ['/brands', 'Brands'], ['/wardrobe', 'Wardrobe'], ['/quiz', 'Style quiz'], ['/about', 'About'],
];

function LocationPopover({ onClose }) {
  const { state, weather, syncLocation, applyLocation, updateState } = useApp();
  const [q, setQ] = useState('');
  const dq = useDebounced(q, 350);
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const loc = state.location;

  useEffect(() => {
    if (dq.trim().length < 2) { setResults([]); return undefined; }
    let off = false;
    api(`/geo/search?q=${encodeURIComponent(dq)}`).then(r => !off && setResults(r.results)).catch(() => !off && setResults([]));
    return () => { off = true; };
  }, [dq]);

  return (
    <motion.div className="popover" initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }}>
      <div className="popover-head">
        <b>{loc ? `${flag(loc.countryCode)} ${loc.city}` : 'Locating…'}</b>
        <span>{loc ? [loc.region, loc.country].filter(Boolean).join(', ') : ''}{loc?.approximate ? ' · approximate' : ''}</span>
        {weather && <span className="pop-weather">{weather.tempC}°C · {weather.summary}</span>}
      </div>
      <button className="btn btn-solid btn-sm" disabled={busy} onClick={async () => { setBusy(true); await syncLocation(); setBusy(false); onClose(); }}>
        <LocateFixed size={15} /> {busy ? 'Locating…' : 'Use my precise location'}
      </button>
      <label className="toggle-row">
        <span><Radio size={14} /> Live sync while I travel</span>
        <input type="checkbox" checked={state.prefs.liveLocation}
          onChange={e => updateState(s => ({ prefs: { ...s.prefs, liveLocation: e.target.checked } }))} />
      </label>
      <label className="search-field">
        <Search size={15} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Or search any city in the world…" />
      </label>
      {!!results.length && (
        <ul className="place-list">
          {results.map(r => (
            <li key={`${r.lat},${r.lon}`}>
              <button onClick={() => { applyLocation(r); onClose(); }}>
                {flag(r.countryCode)} <b>{r.city}</b> <span>{[r.region, r.country].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}

const EASE = [0.76, 0, 0.24, 1];

export default function Nav() {
  const { state, rates, weather, setCurrencyOpen, openChat } = useApp();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [compact, setCompact] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const wrap = useRef(null);
  const loc = state.location;
  const cur = rates.rates[state.currency] ? state.currency : 'USD';

  // The bar reacts to scrolling: wordmark shrinks to a monogram, the rest slides away going down and returns going up.
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setCompact(y > 60);
      if (Math.abs(y - last) > 6) { setHidden(y > 140 && y > last); last = y; }
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { setMenu(false); setLocOpen(false); }, [pathname]);
  useEffect(() => {
    const el = document.documentElement;
    if (menu) { el.style.overflow = 'hidden'; window.__lenis?.stop(); } else { el.style.overflow = ''; window.__lenis?.start(); }
    const key = e => { if (e.key === 'Escape') { setMenu(false); setLocOpen(false); } };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); el.style.overflow = ''; window.__lenis?.start(); };
  }, [menu]);
  useEffect(() => {
    if (!locOpen) return undefined;
    const close = e => { if (wrap.current && !wrap.current.contains(e.target)) setLocOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [locOpen]);
  const shut = useCallback(() => { setMenu(false); setLocOpen(false); }, []);
  const off = hidden && !menu;
  const slide = { y: off ? -70 : 0, opacity: off ? 0 : 1 };

  return (
    <>
      <header className={`bar${menu ? " menu-open" : ""}`}>
        <motion.div className="bar-l" animate={{ opacity: off ? 0 : 1, y: off ? -70 : 0 }} transition={{ duration: 0.5, ease: EASE }}>
          <Link to="/" className={`bar-logo${compact && !menu ? ' compact' : ''}`} onClick={shut} aria-label="Atelier home">
            <span>A</span><span className="rest">TELIER</span><span className="dot">.</span>
          </Link>
        </motion.div>
        <motion.button className="bar-status" onClick={() => setMenu(true)} animate={slide} transition={{ duration: 0.5, ease: EASE }} aria-label="Open menu">
          <i className="live-dot" />{loc ? loc.city : 'Locating'}{weather ? ` · ${weather.tempC}°C` : ''} · {cur}
        </motion.button>
        <div className="bar-r">
          <motion.button className="bar-link" onClick={() => { shut(); openChat(); }} animate={slide} transition={{ duration: 0.5, ease: EASE }}>Stylist</motion.button>
          <button className={`bar-menu${menu ? ' open' : ''}`} onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-label={menu ? 'Close menu' : 'Open menu'}>
            <span className="bm-label"><b>Menu</b><b>Close</b></span>
            <span className="bm-ico"><i /><i /></span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menu && (
          <motion.div className="menu-ov" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.75, ease: EASE }}>
            <nav className="mi-list" aria-label="Main">
              {LINKS.map(([to, label], i) => (
                <NavLink key={to} to={to} onClick={shut} className={({ isActive }) => `mi${isActive ? ' active' : ''}`}>
                  <span className="mi-n">0{i + 1}</span>
                  <span className="mi-mask"><motion.span className="mi-t" initial={{ y: '110%' }} animate={{ y: 0 }} exit={{ y: '110%' }} transition={{ duration: 0.8, delay: 0.25 + i * 0.07, ease: [0.2, 0.7, 0.2, 1] }}>
                    {label}{to === '/wardrobe' && state.saved.length > 0 && <sup>{state.saved.length}</sup>}
                  </motion.span></span>
                </NavLink>
              ))}
            </nav>
            <motion.aside className="menu-side" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.5, duration: 0.6 }}>
              <div className="ms-live">
                <span>Right now</span>
                <b>{loc ? `${flag(loc.countryCode)} ${loc.city}` : 'Locating…'}</b>
                <em>{weather ? `${weather.tempC}°C, ${weather.summary}` : 'Checking the weather'}{rates.rates[cur] ? ` · 1 USD = ${rates.rates[cur] >= 100 ? Math.round(rates.rates[cur]).toLocaleString() : Number(rates.rates[cur]).toFixed(2)} ${cur}` : ''}</em>
              </div>
              <div className="ms-actions">
                <button className="ms-btn solid" onClick={() => { shut(); openChat(); }}>Ask the stylist</button>
                <Link to="/account" className="ms-btn" onClick={shut}>Account</Link>
                <button className="ms-btn" onClick={() => { shut(); setCurrencyOpen(true); }}>Currency: {cur}</button>
                <div className="loc-wrap" ref={wrap}>
                  <button className="ms-btn" onClick={() => setLocOpen(o => !o)} aria-expanded={locOpen}>Change location{state.prefs.liveLocation ? ' · live' : ''}</button>
                  <AnimatePresence>{locOpen && <LocationPopover onClose={() => setLocOpen(false)} />}</AnimatePresence>
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
