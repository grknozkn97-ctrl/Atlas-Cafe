// Business facts, taken from the Google Business Profile (19.10.2026).
export const PLACE_ID = 'ChIJbzySwS7rTRMRRWf2Ug6lcsI';
export const REVIEW_URL = `https://search.google.com/local/writereview?placeid=${PLACE_ID}`;
export const MAPS_URL = `https://www.google.com/maps/place/?q=place_id:${PLACE_ID}`;
export const INSTAGRAM_URL = 'https://www.instagram.com/atlascafefoodbar/';

export const rating = { score: 4.9, count: 126 };

// Opening hours by weekday (0 = Sunday). null = closed. Hours are Podgorica time.
export const hours = [
  null,     // Sunday
  [9, 21],  // Monday
  [9, 21],
  [9, 21],
  [9, 21],
  [9, 21],
  [9, 21],  // Saturday
];

// Days the café is closed regardless of the weekday (public holidays and
// the like), as YYYY-MM-DD in Podgorica time.
export const closedDates = [
  '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05',
  '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', // New Year break
];

const pad = (n) => String(n).padStart(2, '0');

// Today as YYYY-MM-DD in Podgorica time.
export function todayKey() {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Podgorica' }).format(new Date()); } catch { return new Date().toISOString().slice(0, 10); }
}

// Current open state in Podgorica time.
export function openState(now = new Date()) {
  let day = now.getDay();
  let hour = now.getHours() + now.getMinutes() / 60;
  let y = now.getFullYear(); let m = now.getMonth() + 1; let d0 = now.getDate();
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Podgorica', weekday: 'short', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', hour12: false,
    }).formatToParts(now);
    const get = (t) => parts.find((p) => p.type === t)?.value;
    day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    hour = (Number(get('hour')) % 24) + Number(get('minute')) / 60;
    y = Number(get('year')); m = Number(get('month')); d0 = Number(get('day'));
  } catch { /* fall back to device time */ }

  // Hours for the day `i` days from today, or null when closed.
  const hoursOn = (i) => {
    const date = new Date(Date.UTC(y, m - 1, d0 + i));
    const key = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    return closedDates.includes(key) ? null : hours[(day + i) % 7];
  };

  const today = hoursOn(0);
  if (today && hour >= today[0] && hour < today[1]) return { open: true, until: today[1] };
  if (today && hour < today[0]) return { open: false, opensDay: day, opensAt: today[0], today: true };
  for (let i = 1; i <= 14; i += 1) {
    const h = hoursOn(i);
    // A weekday name alone would be misleading more than six days ahead.
    if (h && i > 6) return { open: false };
    if (h) return { open: false, opensDay: (day + i) % 7, opensAt: h[0], today: false, tomorrow: i === 1 };
  }
  return { open: false };
}
