import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useApiData } from '../lib/hooks.js';
import { PageHero, ScrollWords } from '../components/street.jsx';
import useTitle from '../lib/useTitle.js';
import { Reveal } from '../components/motion.jsx';

export default function About() {
  useTitle('How it works — Atelier');
  const health = useApiData('/health');
  const stats = useApiData('/stats');
  const h = health.data, s = stats.data;

  const sources = [
    ['Catalogue', 'DummyJSON + FakeStore + Atelier references', s ? `${s.products.toLocaleString()} sample and reference pieces${s.catalogueLive ? ' · feeds reachable' : ' · offline fallback'}` : '…', s?.catalogueLive],
    ['Exchange rates', 'open.er-api.com', s ? `${s.currencies} currencies · ${s.ratesLive ? 'live' : 'cached'}` : '…', s?.ratesLive],
    ['Location', 'Browser GPS · ipwho.is · BigDataCloud · Open-Meteo geocoding', 'Precise, approximate, or search any city', true],
    ['Weather', 'Open-Meteo', 'Live, refreshed every 15 minutes', true],
    ['Stylist', h ? h.ai : '…', h?.ai === 'Built-in stylist' ? 'Free rule-based stylist; external model needs a provider key' : 'Connected to an external language model', !!h],
    ['Photography', 'Demo catalogue images + brand favicons', h?.photos ? 'Pexels editorial photos enabled' : 'Pexels editorial photos need a free API key', true],
    ['Saved account data', h?.storage || '…', h?.storage?.startsWith('Neon') ? 'Persistent database configured' : 'For Vercel, connect Neon Postgres to keep accounts between visits', !!h?.storage],
  ];

  return (
    <>
      <PageHero variant="manual" kicker="Under the hood" lines={[['THE', ''], ['MANUAL.', 'tag']]}
        sub={<p className="lead">Atelier is a React front end with a Node API. Weather, location, and exchange rates use live public services. The catalogue is demonstration data with sample images and prices, and your account can save your style when the backend database is connected.</p>} />
      <section className="section manifesto small"><ScrollWords text="No gatekeeping. No luxury tax. Live weather and currency, _your_ style, and a stylist that remembers what you like." /></section>

      <section className="section tight">
        <Reveal className="section-head"><h2 className="h2">Where the data <em>comes from.</em></h2></Reveal>
        <div className="source-list">
          {sources.map(([name, src, note, ok], i) => (
            <Reveal key={name} className="source" delay={i * 0.05} y={18}>
              <i className={ok ? 'ok' : 'off'}></i>
              <div><h4>{name}</h4><p>{src}</p></div>
              <span>{note}</span>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section tight">
        <div className="two-col">
          <Reveal>
            <div className="eyebrow">Honest note</div>
            <h2 className="h2">“Every brand in the world” <em>takes partners.</em></h2>
            <p className="body-copy">No free public API exposes every brand's current catalogue. DummyJSON and FakeStore return demonstration listings; Atelier also includes style references and a directory of global and Pakistani brands with live favicons and links. Real product names, stock, prices, and retailer photos require approved retailer or affiliate feeds.</p>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="eyebrow">Your data</div>
            <h2 className="h2">Saved <em>automatically.</em></h2>
            <p className="body-copy">Visitors start with a guest account. When Neon Postgres is connected, saved pieces, Style DNA, looks, currency, location, and chat history are stored for use on another device. You can export or delete your data from the Account page.</p>
            <Link to="/account" className="link-arrow">Open account <ArrowRight size={16} /></Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
