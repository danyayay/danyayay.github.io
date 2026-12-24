/* The public helicopter of Atlantic Airways: where it lands, when it flies and what a seat costs a visitor.
   Typed in by hand (read in December 2026), because the airline has no open data. Check it once a year, see README.md.
   Used by planner.js (prices, next flights) and islands.js (the helicopter on the map). Times are minutes after midnight. */
window.FAROE_HELI = (function () {
  'use strict';
  // id: name, latitude, longitude, nearest bus or ferry stop
  const PORTS = {
    vagar: ['Vágar Airport', 62.0659, -7.2792, 'vaga_airport_fl_gv_llurin'], mykines: ['Mykines', 62.10215, -7.6459, 'mykines'], torshavn: ['Tórshavn', 62.02168, -6.75743, 'torshavn'],
    klaksvik: ['Klaksvík', 62.21764, -6.57636, 'klaksvik'], svinoy: ['Svínoy', 62.27664, -6.34147, 'svinoy'], kirkja: ['Kirkja', 62.31718, -6.31332, 'kirkja'], hattarvik: ['Hattarvík', 62.33028, -6.27663, 'hattarvik'],
    skuvoy: ['Skúvoy', 61.76956, -6.80345, 'skuvoy'], dimun: ['Stóra Dímun', 61.68533, -6.75845, null], frodba: ['Froðba', 61.54369, -6.77443, 'tv_royri']
  };
  const WALK = { torshavn: 'The heliport is at Boðanes, about 2 km from the bus terminal.', frodba: 'The heliport is about 3 km from the ferry in Tvøroyri.', dimun: 'Two families live on Stóra Dímun. There is no ferry, only this helicopter.' };
  // Weekdays (0 = Sunday), 'summer' = only June to August, 'winter' = only the other months. A place twice in a row: it waits there.
  const MYKINES = 'vagar 10:30 mykines 10:41 vagar 10:52', LONG = 'vagar 11:10 torshavn 11:22 skuvoy 11:37 dimun 11:42 frodba 11:51 frodba 12:35 dimun 12:44 skuvoy 12:49 torshavn 13:04 klaksvik 13:16 svinoy 13:28 kirkja 13:32 hattarvik 13:35 klaksvik 13:53 klaksvik 14:40 torshavn 14:52 vagar 15:04';
  const FLIGHTS = [
    [1, 'winter', MYKINES], [1, 'summer', LONG],
    [3, '', MYKINES], [3, '', LONG],
    [5, '', MYKINES], [5, '', 'vagar 11:10 torshavn 11:22 klaksvik 11:34 svinoy 11:46 kirkja 11:50 hattarvik 11:53 klaksvik 12:11 klaksvik 13:00 torshavn 13:12 skuvoy 13:27 dimun 13:32 frodba 13:41 frodba 14:10 dimun 14:19 skuvoy 14:24 torshavn 14:39 vagar 14:51'], [5, '', 'vagar 15:00 mykines 15:11 vagar 15:22'],
    [0, '', 'vagar 12:20 mykines 12:31 vagar 12:42'], [0, '', 'vagar 13:00 torshavn 13:12 skuvoy 13:27 dimun 13:32 skuvoy 13:37 torshavn 13:52 klaksvik 14:04 klaksvik 14:35 svinoy 14:47 kirkja 14:51 hattarvik 14:54 klaksvik 15:12 torshavn 15:24 vagar 15:36']
  ].map(([wd, season, s]) => { const w = s.split(' '), at = []; for (let i = 0; i < w.length; i += 2) at.push([w[i], +w[i + 1].slice(0, 2) * 60 + +w[i + 1].slice(3)]); return { wd: wd, season: season, at: at }; });
  // One way, for visitors, in Danish or Faroese kroner: three times what residents pay (rule since September 2022). Other pairs lie between LOW and HIGH.
  const LOW = 255, HIGH = 1080, FARES = { 'mykines vagar': 435, 'klaksvik vagar': 1080, 'torshavn vagar': 645, 'svinoy torshavn': 645, 'frodba skuvoy': 255, 'frodba torshavn': 645, 'hattarvik torshavn': 645, 'kirkja klaksvik': 330, 'hattarvik klaksvik': 330 };

  const time = d => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)), next = (d, n) => new Date(time(d) + n * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return y + String(Math.floor(n / 31)).padStart(2, '0') + String(n % 31 + 1).padStart(2, '0'); };
  // All flights of a day (yyyymmdd). None on 24, 25 and 31 December, 1 January and Whit Sunday. 26 December and Whit Monday are like a Sunday.
  function on(day) {
    const md = day.slice(4), whit = next(easter(+day.slice(0, 4)), 49); if (['1224', '1225', '1231', '0101'].includes(md) || day === whit) return [];
    const wd = md === '1226' || day === next(whit, 1) ? 0 : new Date(time(day)).getUTCDay(), summer = +md.slice(0, 2) >= 6 && +md.slice(0, 2) <= 8;
    return FLIGHTS.filter(f => f.wd === wd && (!f.season || (f.season === 'summer') === summer)).map(f => f.at);
  }
  // Ways to get from a to b on a day without changing: [{ day, at: [[place, minutes], ...] }]
  function between(a, b, day) {
    const out = []; for (const at of on(day)) at.forEach(([p], i) => { if (p !== a) return; for (let j = i + 1; j < at.length && at[j][0] !== a; j++) if (at[j][0] === b) { out.push({ day: day, at: at.slice(i, j + 1) }); return; } });
    return out;
  }
  // The next flights from a to b, starting at a day and a time, looking up to four weeks ahead.
  function coming(a, b, day, mins, most) { const out = []; for (let n = 0; n < 28 && out.length < most; n++) { const d = next(day, n); for (const f of between(a, b, d)) if (n || f.at[0][1] >= mins) out.push(f); } return out.slice(0, most); }
  return {
    book: 'https://www.atlanticairways.com/helicopter/', photo: { by: 'Ymblanter', licence: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:S%C3%B8rv%C3%A1gur_V%C3%A1gar_Airport_AugustaWestland_AW139_OY-HIL_of_Atlantic_Airways.jpg' },
    ports: Object.keys(PORTS).map(id => ({ id: id, name: PORTS[id][0], lat: PORTS[id][1], lon: PORTS[id][2], stop: PORTS[id][3], walk: WALK[id] || '' })),
    low: LOW, high: HIGH, euro: kr => Math.round(kr / 7.46), fare: (a, b) => FARES[[a, b].sort().join(' ')] || null, on: on, between: between, coming: coming
  };
})();
