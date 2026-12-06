import { useEffect, useRef } from 'react';

// Soft ring that trails the pointer and swells over links and buttons. Fine pointers only.
export default function Cursor() {
  const ring = useRef(null);
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return undefined;
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0, big = false;
    const move = e => { tx = e.clientX; ty = e.clientY; big = !!e.target.closest?.('a, button, [data-cursor], .pl-bar'); };
    addEventListener('pointermove', move, { passive: true });
    const tick = () => { x += (tx - x) * 0.18; y += (ty - y) * 0.18; if (ring.current) ring.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${big ? 2.2 : 1})`; raf = requestAnimationFrame(tick); };
    tick();
    return () => { cancelAnimationFrame(raf); removeEventListener('pointermove', move); };
  }, []);
  return <div className="cursor-ring" ref={ring} aria-hidden="true" />;
}
