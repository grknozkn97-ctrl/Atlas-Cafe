import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useLang } from '@/lib/store.jsx';
import { CloseIcon } from './icons.jsx';

import { INSTAGRAM_URL as INSTAGRAM, REVIEW_URL as GOOGLE } from '@/data/business.js';
import { track } from '@/lib/track.js';
import { isHalloween, isNewYear } from '@/data/theme.js';
import { season } from '@/data/season.js';

const today = () => new Date().toISOString().slice(0, 10);
const get = (s, k) => { try { return s.getItem(k); } catch { return null; } };
const set = (s, k, v) => { try { s.setItem(k, v); } catch { /* storage off */ } };

/*
  Atlas, the coffee bean. Like the titan in the logo he carries the world,
  here a tiny glass with the map in the coffee.

  Manners, so he never gets in the way:
  - stays out of sight for the first 20 seconds, and until the guest has
    opened a dish or scrolled a good part of the menu;
  - says one short thing, then tucks back to a small peek after 12 seconds;
  - hides while a card or list is open;
  - at most two speech bubbles per visit; "Not now" or ✕ silences him for the day;
  - first visit: Instagram. Back on the menu 25+ minutes later (the meal is
    usually over): asks for a Google review.
*/
export default function Mascot({ suppressed }) {
  const { t: base, lang } = useLang();
  const t = season ? { ...base, ...season.hui[lang] } : base;
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState('off'); // off | peek | talk
  const [kind, setKind] = useState('insta');
  const engaged = useRef(false);
  const ready = useRef(false);
  const collapseTimer = useRef(null);

  const silenced = () => get(localStorage, 'atlas-mascot-quiet') === today();
  const talksUsed = () => Number(get(sessionStorage, 'atlas-mascot-talks') || 0);

  // First time seen today, used to tell a returning guest from a new one.
  const firstSeen = useRef(0);
  useEffect(() => {
    const key = 'atlas-first-seen';
    const raw = get(localStorage, key);
    const [day, ts] = (raw || '').split('|');
    if (day === today() && ts) firstSeen.current = Number(ts);
    else { firstSeen.current = Date.now(); set(localStorage, key, `${today()}|${firstSeen.current}`); }
  }, []);

  const talk = useCallback((which) => {
    if (silenced() || talksUsed() >= 2) { setPhase((p) => (p === 'off' && !silenced() ? 'peek' : p)); return; }
    set(sessionStorage, 'atlas-mascot-talks', String(talksUsed() + 1));
    setKind(which);
    setPhase('talk');
    clearTimeout(collapseTimer.current);
    collapseTimer.current = setTimeout(() => setPhase('peek'), 12000);
  }, []);

  const pickKind = () => (Date.now() - firstSeen.current > 25 * 60 * 1000 ? 'google' : 'insta');

  const maybeStart = useCallback(() => {
    if (ready.current && engaged.current && !silenced()) {
      ready.current = false; // only once
      talk(pickKind());
    }
  }, [talk]);

  useEffect(() => {
    if (silenced()) return undefined;
    const timer = setTimeout(() => { ready.current = true; maybeStart(); }, 20000);
    const onEngage = () => { engaged.current = true; maybeStart(); };
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > 0.3) onEngage();
    };
    window.addEventListener('atlas:engaged', onEngage);
    window.addEventListener('scroll', onScroll, { passive: true });
    // Coming back to the tab after a while: the meal is likely done.
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > 20 * 60 * 1000 && !silenced()) talk('google');
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(timer); clearTimeout(collapseTimer.current);
      window.removeEventListener('atlas:engaged', onEngage);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [maybeStart, talk]);

  const quiet = () => { set(localStorage, 'atlas-mascot-quiet', today()); setPhase('off'); };

  const visible = phase !== 'off' && !suppressed;
  const href = kind === 'google' ? GOOGLE : INSTAGRAM;

  return (
    <div className="mascot" aria-live="polite">
      <AnimatePresence>
        {visible && phase === 'talk' && (
          <motion.div
            key="bubble"
            className="bubble"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
            style={{ transformOrigin: 'bottom right' }}
          >
            <button type="button" className="x" onClick={quiet} aria-label={t.close}><CloseIcon /></button>
            <p>{kind === 'google' ? t.mascotGoogle : t.mascotInsta}</p>
            <a className={`go ${kind === 'insta' ? 'insta' : ''}`} href={href} target="_blank" rel="noopener noreferrer" onClick={() => { track('Mascot link', { kind }); setPhase('peek'); }}>
              {kind === 'google' ? `★ ${t.mascotGoogleCta}` : t.mascotInstaCta}
            </a>
            <button type="button" className="later" onClick={quiet}>{t.notNow}</button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {visible && (
          <motion.button
            key="stage"
            type="button"
            className="mascot-stage"
            aria-label={t.mascotLabel}
            aria-expanded={phase === 'talk'}
            onClick={() => {
              if (phase === 'talk') { setPhase('peek'); return; }
              setKind(pickKind()); setPhase('talk');
              clearTimeout(collapseTimer.current);
              collapseTimer.current = setTimeout(() => setPhase('peek'), 12000);
            }}
            initial={{ y: 140 }}
            animate={{ y: 0 }}
            exit={{ y: 140 }}
            transition={reduce ? { duration: 0.01 } : { type: 'spring', stiffness: 260, damping: 24 }}
          >
            {/* Atlas lives in a cup: he rises out of it to talk and sinks back to a peek. */}
            <span className="bean-well">
              <motion.span
                className="bean"
                animate={{ y: phase === 'peek' ? 22 : 0 }}
                transition={reduce ? { duration: 0.01 } : { type: 'spring', stiffness: 300, damping: 20 }}
              >
                {isNewYear ? <Santa talking={phase === 'talk'} reduce={reduce} /> : <Bean talking={phase === 'talk'} reduce={reduce} />}
              </motion.span>
            </span>
            {isHalloween ? <Cauldron /> : isNewYear ? <SnowCup /> : <Cup />}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function Cup() {
  return (
    <svg className="cup" viewBox="0 0 92 44" aria-hidden="true">
      <ellipse cx="46" cy="39" rx="40" ry="5" fill="#e4d8bf" />
      <ellipse cx="46" cy="37.5" rx="30" ry="3.2" fill="#d3c4a4" />
      <path d="M78 14 c9 0 10 13 0 13" fill="none" stroke="#fffdf7" strokeWidth="5" />
      <path d="M78 14 c9 0 10 13 0 13" fill="none" stroke="#d9cfba" strokeWidth="1.2" />
      <path d="M12 7 H80 L76 29 Q74 36 64 36 H28 Q18 36 16 29 Z" fill="#fffdf7" stroke="#d9cfba" strokeWidth="1.2" />
      <path d="M13.6 14 H78.4 L77.6 18.5 H14.5 Z" fill="#2c4a38" />
      <ellipse cx="46" cy="7" rx="34" ry="3.4" fill="none" stroke="#d9cfba" strokeWidth="1.2" />
    </svg>
  );
}

// New Year: the usual cup with a snow cap on the rim, a red band and holly.
function SnowCup() {
  return (
    <svg className="cup" viewBox="0 0 92 44" aria-hidden="true">
      <ellipse cx="46" cy="39" rx="40" ry="5" fill="rgba(0,0,0,0.3)" />
      <path d="M78 14 c9 0 10 13 0 13" fill="none" stroke="#fffdf7" strokeWidth="5" />
      <path d="M78 14 c9 0 10 13 0 13" fill="none" stroke="#d9cfba" strokeWidth="1.2" />
      <path d="M12 7 H80 L76 29 Q74 36 64 36 H28 Q18 36 16 29 Z" fill="#fffdf7" stroke="#d9cfba" strokeWidth="1.2" />
      <path d="M13.6 14 H78.4 L77.6 18.5 H14.5 Z" fill="#c8312e" />
      <path d="M9 7.5 Q14 2 22 5 Q30 1 38 4.5 Q46 1 54 4.5 Q62 1 70 4.5 Q78 2 83 7.5 Q84 11 79 10.5 Q76 13 72 10.5 Q66 13 60 10.6 Q52 13 46 10.6 Q38 13 32 10.6 Q24 13 18 10.6 Q11 12 9 7.5 Z" fill="#ffffff" />
      <g transform="translate(20 22)">
        <path d="M0 0 C-5 -5 -9 -3 -10 -1 c2 0 2 2 4 2 c-1 1 1 3 2 2 c1 1 3 1 4 -3Z" fill="#2f7a49" />
        <path d="M0 0 C5 -5 9 -3 10 -1 c-2 0 -2 2 -4 2 c1 1 -1 3 -2 2 c-1 1 -3 1 -4 -3Z" fill="#3a8c55" />
        <circle cx="-1.4" cy="1" r="1.8" fill="#e04a40" /><circle cx="1.6" cy="1.2" r="1.8" fill="#d2413a" />
      </g>
    </svg>
  );
}

function Cauldron() {
  return (
    <svg className="cup" viewBox="0 0 92 44" aria-hidden="true">
      <ellipse cx="46" cy="40" rx="34" ry="4" fill="rgba(0,0,0,0.35)" />
      <path d="M22 36 l-4 6 M70 36 l4 6" stroke="#0d0b0a" strokeWidth="4" strokeLinecap="round" />
      <path d="M10 8 H82 Q86 30 66 37 H26 Q6 30 10 8 Z" fill="#1c1916" stroke="#3b342d" strokeWidth="1.4" />
      <path d="M14 18 Q46 26 78 18" stroke="#3b342d" strokeWidth="1.2" fill="none" opacity="0.8" />
      <ellipse cx="46" cy="8" rx="37" ry="4.6" fill="#2a2520" stroke="#4a4239" strokeWidth="1.4" />
      <ellipse cx="46" cy="8" rx="33" ry="2.8" fill="#7bc65b" opacity="0.9" />
      <circle cx="30" cy="5" r="2.2" fill="#a8e88a" opacity="0.9" />
      <circle cx="60" cy="4" r="1.6" fill="#a8e88a" opacity="0.85" />
      <circle cx="68" cy="6" r="1.1" fill="#a8e88a" opacity="0.8" />
    </svg>
  );
}

// New Year: Santa sits in the cup instead of the coffee bean.
function Santa({ talking, reduce }) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => { setBlink(true); setTimeout(() => setBlink(false), 140); }, 3800);
    return () => clearInterval(id);
  }, [reduce]);
  const breathe = reduce ? {} : { scaleY: [1, 1.02, 1], transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } };
  const wave = reduce ? {} : { rotate: talking ? [0, -18, 0] : [0, -6, 0], transition: { duration: talking ? 1.1 : 3, repeat: Infinity, ease: 'easeInOut' } };

  return (
    <svg viewBox="0 0 100 118" role="img" aria-hidden="true">
      <ellipse cx="50" cy="113" rx="22" ry="3.5" fill="rgba(0,0,0,0.25)" />
      {/* boots */}
      <ellipse cx="41" cy="108" rx="7.5" ry="4.2" fill="#1d1612" />
      <ellipse cx="59" cy="108" rx="7.5" ry="4.2" fill="#1d1612" />
      {/* waving arm (behind the body) */}
      <motion.g animate={wave} style={{ transformOrigin: '68px 70px' }}>
        <path d="M68 70 C 76 62, 82 52, 84 44" stroke="#c8312e" strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d="M80 48 C 83 45, 86 43, 86 42" stroke="#fffaf0" strokeWidth="8" fill="none" strokeLinecap="round" />
        <circle cx="86" cy="39" r="5" fill="#f1c7a5" />
      </motion.g>
      <motion.g animate={breathe} style={{ transformOrigin: '50px 106px' }}>
        {/* coat */}
        <path d="M30 70 C 26 90, 28 100, 32 104 H 68 C 72 100, 74 90, 70 70 C 64 62, 36 62, 30 70 Z" fill="#c8312e" />
        <path d="M30 104 H 70 V 108 C 60 111, 40 111, 30 108 Z" fill="#fffaf0" />
        <rect x="29" y="86" width="42" height="5" rx="2" fill="#2a1a0e" />
        <rect x="47" y="85" width="6" height="7" rx="1.2" fill="#f2cf63" />
        <path d="M50 70 V 85" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" />
        {/* other arm */}
        <path d="M32 72 C 24 78, 22 86, 24 92" stroke="#c8312e" strokeWidth="8" fill="none" strokeLinecap="round" />
        <circle cx="24" cy="95" r="5" fill="#fffaf0" />
        {/* head */}
        <circle cx="50" cy="56" r="16" fill="#f1c7a5" />
        {/* beard */}
        <path d="M34 58 C 33 76, 44 84, 50 84 C 56 84, 67 76, 66 58 C 62 66, 56 66, 50 64 C 44 66, 38 66, 34 58 Z" fill="#fffaf0" />
        <path d="M43 62 C 46 60, 54 60, 57 62" stroke="#e8e0d0" strokeWidth="1.2" fill="none" />
        {/* moustache + mouth */}
        {talking ? <ellipse cx="50" cy="63" rx="3.5" ry="3" fill="#7a2a22" /> : null}
        <path d="M41 61 C 45 57, 49 59, 50 61 C 51 59, 55 57, 59 61 C 56 64, 52 64, 50 62 C 48 64, 44 64, 41 61 Z" fill="#fffaf0" />
        {/* nose + cheeks */}
        <circle cx="50" cy="57" r="3.4" fill="#e6a68a" />
        <circle cx="40" cy="58" r="3.4" fill="#e89c88" opacity="0.5" />
        <circle cx="60" cy="58" r="3.4" fill="#e89c88" opacity="0.5" />
        {/* eyes */}
        {blink ? (
          <>
            <path d="M40.5 52 h6" stroke="#14100c" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M53.5 52 h6" stroke="#14100c" strokeWidth="2.2" strokeLinecap="round" />
          </>
        ) : (
          <>
            <ellipse cx="43.5" cy="52" rx="2.6" ry="3.2" fill="#14100c" />
            <ellipse cx="56.5" cy="52" rx="2.6" ry="3.2" fill="#14100c" />
            <circle cx="44.4" cy="50.8" r="1" fill="#fff" />
            <circle cx="57.4" cy="50.8" r="1" fill="#fff" />
          </>
        )}
        <path d="M39 47 q4 -2.5 8 -0.5 M53 46.5 q4 -2 8 0.5" stroke="#fffaf0" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        {/* hat */}
        <path d="M33 46 C 35 28, 52 22, 66 30 C 74 35, 80 44, 82 52 C 76 46, 70 42, 68 44 L 70 47 Z" fill="#c8312e" />
        <path d="M31 46.5 C 42 40, 60 39, 69 46.5 L 68 52 C 59 47, 41 47, 32 52 Z" fill="#fffaf0" />
        <circle cx="83" cy="53" r="5" fill="#fffaf0" />
      </motion.g>
    </svg>
  );
}

function Bean({ talking, reduce }) {
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (reduce) return undefined;
    const id = setInterval(() => { setBlink(true); setTimeout(() => setBlink(false), 140); }, 3800);
    return () => clearInterval(id);
  }, [reduce]);

  const breathe = reduce ? {} : { scaleY: [1, 1.025, 1], transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } };
  const lift = reduce ? {} : { y: talking ? [0, -3, 0] : [0, -1.2, 0], transition: { duration: talking ? 1.4 : 3.2, repeat: Infinity, ease: 'easeInOut' } };

  return (
    <svg viewBox="0 0 100 118" role="img" aria-hidden="true">
      <defs>
        <radialGradient id="beanShade" cx="38%" cy="34%" r="75%">
          <stop offset="0" stopColor="#8a5a36" />
          <stop offset="0.55" stopColor="#6a4126" />
          <stop offset="1" stopColor="#4a2c18" />
        </radialGradient>
        <clipPath id="bowl"><circle cx="50" cy="21" r="15.5" /></clipPath>
      </defs>

      {/* ground shadow */}
      <ellipse cx="50" cy="113" rx="22" ry="3.5" fill="rgba(23,39,30,0.18)" />

      {/* the world in a glass, held overhead (a jack-o'-lantern at Halloween) */}
      {isHalloween ? (
        <motion.g animate={lift}>
          <path d="M50 6 q2 -5 6 -5" stroke="#3d5a2a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <ellipse cx="50" cy="22" rx="17" ry="14.5" fill="#e8762c" stroke="#7a3510" strokeWidth="1.6" />
          <path d="M42 9 Q38 22 42 35 M58 9 Q62 22 58 35 M50 8 V36" stroke="#c45a18" strokeWidth="1.3" fill="none" opacity="0.8" />
          <path d="M41 18 l4 -4 l3 4 Z M52 18 l4 -4 l3 4 Z" fill="#ffd36b" />
          <path d="M40 25 q10 9 20 0 l-3 3 l-3 -2 l-4 3 l-3 -3 l-3 2 Z" fill="#ffd36b" />
        </motion.g>
      ) : (
      <motion.g animate={lift}>
        <path d="M50 37 L50 44" stroke="#17271e" strokeWidth="2.4" strokeLinecap="round" />
        <g clipPath="url(#bowl)">
          <rect x="30" y="2" width="40" height="40" fill="#efe2c4" />
          <path d="M33 13 q5-3 9 0 t9 1 t8-2 M36 18 q4 2 8 0" stroke="#d8c39a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M30 24 q6-4 12 0 t12 0 t12 -1 V42 H30Z" fill="#7a4524" />
          <path d="M40 27 q3 2 7 1 q2 3 -1 6 q-4 1 -6 -2Z M56 26 q4 1 6 4 q-3 2 -6 0Z" fill="#9c6236" />
        </g>
        <circle cx="50" cy="21" r="15.5" fill="none" stroke="#17271e" strokeWidth="2.6" />
        <path d="M41 11 q3-3 7-3.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.8" />
      </motion.g>
      )}

      {/* arms */}
      <path d="M31 63 C 25 54, 30 44, 39 36" stroke="#4a2c18" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M69 63 C 75 54, 70 44, 61 36" stroke="#4a2c18" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="39.5" cy="35.5" r="3.6" fill="#5a3620" />
      <circle cx="60.5" cy="35.5" r="3.6" fill="#5a3620" />

      {/* feet */}
      <ellipse cx="41" cy="108" rx="7" ry="4" fill="#2b1a0e" />
      <ellipse cx="59" cy="108" rx="7" ry="4" fill="#2b1a0e" />

      {/* the bean */}
      <motion.g animate={breathe} style={{ transformOrigin: '50px 106px' }}>
        <ellipse cx="50" cy="76" rx="24" ry="30" fill="url(#beanShade)" />
        <path d="M60 49 C 68 64, 64 88, 54 104" stroke="#2f1b0d" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d="M61.5 52 C 67 66, 64 84, 57 98" stroke="#a87a52" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.6" />
        <ellipse cx="38" cy="62" rx="5" ry="8" fill="#fff" opacity="0.12" transform="rotate(-18 38 62)" />

        {/* face */}
        <g>
          {blink ? (
            <>
              <path d="M36.5 71 h7" stroke="#14100c" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M48.5 71 h7" stroke="#14100c" strokeWidth="2.4" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="40" cy="71" rx="3.3" ry="4.2" fill="#14100c" />
              <ellipse cx="52" cy="71" rx="3.3" ry="4.2" fill="#14100c" />
              <circle cx="41.2" cy="69.4" r="1.2" fill="#fff" />
              <circle cx="53.2" cy="69.4" r="1.2" fill="#fff" />
            </>
          )}
          <circle cx="34.5" cy="79" r="3.2" fill="#d98b6a" opacity="0.45" />
          <circle cx="57.5" cy="79" r="3.2" fill="#d98b6a" opacity="0.45" />
          {talking ? (
            <path d="M42 79 q4 6 8 0 z" fill="#2a120a" />
          ) : (
            <path d="M42 79.5 q4 3.6 8 0" stroke="#14100c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          )}
        </g>
      </motion.g>
    </svg>
  );
}
