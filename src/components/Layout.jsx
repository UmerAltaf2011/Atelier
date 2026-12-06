import { Link, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { useApp } from '../store.jsx';
import Nav from './Nav.jsx';
import ChatDrawer from './ChatDrawer.jsx';
import ProductModal from './ProductModal.jsx';
import CurrencyDialog from './CurrencyDialog.jsx';
import Fluid from './Fluid.jsx';
import Cursor from './Cursor.jsx';
import Lenis from 'lenis';

function ScrollBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  return <motion.div className="scroll-bar" style={{ scaleX }} />;
}

function Footer() {
  const { saveStatus, online, user } = useApp();
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="logo big">ATELIER<span>.</span></div>
        <div className="footer-cols">
          <div><Link to="/shop">Discover</Link><Link to="/brands">Brands</Link><Link to="/quiz">Style quiz</Link></div>
          <div><Link to="/wardrobe">Wardrobe</Link><Link to="/account">Account</Link><Link to="/about">How it works</Link></div>
        </div>
      </div>
      <div className="footer-bottom">
        <span className="status"><i className={online ? 'ok' : 'off'}></i>{online ? 'Connected' : 'Offline mode'}</span>
        <span>{user?.guest === false ? 'Synced to your account' : 'Auto-saved as guest'}{saveStatus.state === 'saving' ? ', saving…' : ''}</span>
        <span>© 2026 Atelier</span>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const l = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
    window.__lenis = l; let raf;
    const loop = t => { l.raf(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); l.destroy(); window.__lenis = null; };
  }, []);
  const { toastState, openChat, chat } = useApp();

  useEffect(() => {
    if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 60);
    else { window.__lenis ? window.__lenis.scrollTo(0, { immediate: true }) : window.scrollTo({ top: 0, behavior: 'instant' }); }
  }, [pathname, hash]);

  return (
    <>
      {pathname === '/' && <><Fluid /><Cursor /></>}
      <ScrollBar />
      <Nav />
      <AnimatePresence mode="wait">
        <motion.main key={pathname} className="page" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}>
          <Outlet />
        </motion.main>
      </AnimatePresence>
      <Footer />
      {!chat.open && (
        <motion.button className="fab" onClick={() => openChat()} aria-label="Open AI stylist"
          initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.2, type: 'spring' }} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.94 }}>
          <Sparkles size={22} /><span className="fab-ring"></span>
        </motion.button>
      )}
      <ChatDrawer />
      <ProductModal />
      <CurrencyDialog />
      <div className={`toast${toastState.show ? ' show' : ''}`} role="status" aria-live="polite">{toastState.msg}</div>
    </>
  );
}
