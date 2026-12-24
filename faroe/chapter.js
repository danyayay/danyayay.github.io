/* The last stop of the scroll: the Faroe Islands. The map itself is islands.js, the same file the journey planner uses.
   Its data (about 60 KB zipped) loads only when a visitor gets close to this chapter. */
(function () {
  'use strict';
  const play = document.querySelector('.play'), stage = play.querySelector('.stage'), sec = play.querySelector('[data-chapter="faroe"]'), cv = stage.querySelector('.isles'), labels = stage.querySelector('.places');
  const slider = sec.querySelector('input'), out = sec.querySelector('output'), line = sec.querySelector('.riding'), rides = [...sec.querySelectorAll('[data-ride]')];
  let map = null, heli = null, today = '', asked = false, fly = 0, ride = '', trip = -1;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const pad2 = n => String(n).padStart(2, '0');
  async function start() {
    if (asked) return; asked = true;
    await Promise.all([load('faroe/terrain.js'), load('faroe/timetable.js'), load('faroe/heli.js')]); await load('faroe/islands.js');
    heli = window.FAROE_HELI; map = window.FaroeMap(cv, { mode: 'orbit', labels: labels, onPick: pick, onTick: tick, heli: heli }); if (!map) return; today = map.day;
    map.home(); map.mins = 600; map.rate = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 5; map.draw(); window.isles = map; show();
  }
  const name = i => map.stops[i].name.replace(/ \(ferry\)$/, '');
  function tick(m) {
    if (m >= 1439) map.mins = 330; if (document.activeElement !== slider || !slider.matches(':active')) slider.value = m; out.textContent = pad2(Math.floor(m / 60)) + ':' + pad2(Math.floor(m % 60));
  }
  // Which vehicle the camera follows. When its trip ends it moves to the next one.
  function track() {
    let v = map.fleet.find(q => q.hop.trip === trip);
    if (!v) { v = map.fleet.filter(q => (q.kind === 'ferry') === (ride === 'ferry')).sort((a, b) => (b.hop.t1 - map.mins) - (a.hop.t1 - map.mins))[0]; trip = v ? v.hop.trip : -1; }
    const say = v ? (v.kind === 'ferry' ? 'Ferry ' : 'Bus ') + map.data.routes[v.hop.route][0] + ', ' + name(v.hop.from) + ' to ' + name(v.hop.to) : 'Nothing is running right now. Turn the clock.'; if (line.textContent !== say) line.textContent = say;
    return v && { x: v.x, z: v.z };
  }
  // The helicopter flies on some days only, so the map moves to its next day with flights, just before it takes off.
  const port = id => heli.ports.find(p => p.id === id).name, date = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6)));
  function board() {
    const next = heli.coming('vagar', 'mykines', today, 0, 1)[0]; if (next) map.day = next.day; const f = heli.on(map.day), first = f.length && f[0][0][1], last = f.length && f[f.length - 1].slice(-1)[0][1]; if (f.length && (map.mins < first - 1 || map.mins > last)) map.mins = first - 0.5;
  }
  function soar() {
    const c = map.copter; if (!c) return null; const f = c.flight, more = heli.on(map.day).some(at => at[0][1] > map.mins), on = map.day === today ? '' : ' on ' + date(map.day).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' });
    const say = c.hop ? 'Helicopter, ' + port(c.hop[0]) + ' to ' + port(c.hop[1]) + on : f ? 'Helicopter, waiting in ' + port(f.at[f.i - 1][0]) + on : more ? 'Helicopter, waiting for its next flight' + on : 'No more flights' + (on || ' today') + '. Turn the clock.'; if (line.textContent !== say) line.textContent = say;
    map.rate = c.hop ? 0.8 : f || more ? 6 : 1.4; const up = c.y / Math.tan(map.view.pitch); return { x: c.x + Math.sin(map.view.yaw) * up, z: c.z - Math.cos(map.view.yaw) * up };
  }
  function go(kind, id) {
    if (kind === 'heli') board(); else map.day = today;
    ride = kind; trip = id ?? -1; rides.forEach(b => b.setAttribute('aria-pressed', !!kind && b.dataset.ride === kind));
    if (!kind) { map.home(); map.rate = 5; line.textContent = ''; return; }
    map.goal.dist = 24; map.goal.pitch = 0.72; map.rate = 1.4; map.follow(kind === 'heli' ? soar : track);
  }
  function pick(hit) { if (!hit) return; if (hit.vehicle) go(hit.vehicle.kind === 'ferry' ? 'ferry' : 'bus', hit.vehicle.hop.trip); else if (hit.heli) go('heli'); else if (hit.stop) map.pick([hit.stop.i]); }
  rides.forEach(b => b.addEventListener('click', () => { if (map) go(b.dataset.ride); }));
  slider.addEventListener('input', () => { if (map) map.mins = +slider.value; });
  function show() { stage.classList.toggle('flying', fly > 0 && fly < 1); stage.classList.toggle('away', !!map && fly > 0.5); stage.classList.toggle('landed', !!map && fly > 0.97); if (map) map.run(fly > 0.45); }
  addEventListener('resize', () => { if (map && !ride) setTimeout(() => map.home(), 60); });
  play.addEventListener('travel', e => { fly = e.detail; show(); });
  if ('IntersectionObserver' in window) new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) start().catch(() => {}); }, { rootMargin: '160% 0px' }).observe(sec);
})();
