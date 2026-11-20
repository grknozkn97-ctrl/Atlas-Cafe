import { track as vercelTrack } from '@vercel/analytics';

// Small wrapper so a blocked or missing analytics script never breaks the menu.
// Events go to Vercel Analytics and to Umami (Umami > Events).
export function track(name, props) {
  try { vercelTrack(name, props); } catch { /* ignore */ }
  try { if (typeof window !== 'undefined' && window.umami) window.umami.track(name, props); } catch { /* ignore */ }
}
