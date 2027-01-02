(() => {
  const $ = (id) => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // The film starts by itself, without sound, as the envelope has opened. One button stops it.
  const film = document.querySelector('video');
  const button = $('play');
  if (film && button) {
    const label = () => (button.textContent = film.paused ? 'Play' : 'Pause');
    film.addEventListener('play', label);
    film.addEventListener('pause', label);
    button.hidden = false;
    button.addEventListener('click', () => (film.paused ? film.play() : film.pause()));
    label();
    if (!still) setTimeout(() => film.play().catch(label), 1150);
  }

  // The night: scrolling moves the clock from 19:40 to 08:00 and the dove across.
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i');
    s.style.left = `${random() * 100}%`;
    s.style.top = `${random() * 100}%`;
    s.style.opacity = 0.3 + random() * 0.7;
    $('stars').append(s);
  }
  // Each colour at dusk, night, late night and morning.
  const COLOURS = {
    sky: ['#e9a777', '#1e2c3d', '#22344a', '#f2d9a8'],
    h1: ['#b98a4a', '#2b3c48', '#2f4350', '#d9bf78'],
    h2: ['#9a8a45', '#24343d', '#283b45', '#b9b162'],
    h3: ['#77803f', '#1d2b31', '#21323a', '#8f9c50'],
    h4: ['#56662f', '#162226', '#1a292e', '#66783c'],
    wall: ['#F3EEE6', '#46535b', '#4b5961', '#F3EEE6'],
    roof: ['#B5532F', '#33291f', '#3a2f27', '#B5532F'],
    lamp: ['#E0A526', '#F2C24E', '#22313c', '#E0A526'],
  };
  const AT = [0.08, 0.3, 0.7, 0.86];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const colour = (key, p) => {
    let i = 0;
    while (i < 2 && p > AT[i + 1]) i++;
    const t = clamp((p - AT[i]) / (AT[i + 1] - AT[i]));
    const a = rgb(COLOURS[key][i]);
    const b = rgb(COLOURS[key][i + 1]);
    return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * t))})`;
  };
  const night = $('night');
  const sky = $('sky');
  const dove = $('dove');
  const lines = $('say').children;
  const draw = () => {
    const h = sky.offsetHeight;
    const w = innerWidth;
    const p = clamp((scrollY - night.offsetTop) / (night.offsetHeight - h));
    const dark = p > 0.17 && p < 0.77;
    sky.style.background = colour('sky', p);
    sky.classList.toggle('dark', dark);
    for (const key of Object.keys(COLOURS)) if (key !== 'sky') $(key).setAttribute('fill', colour(key, p));
    $('stars').style.opacity = Math.max(0, Math.min(1, (p - 0.18) * 8, (0.76 - p) * 8));
    const m = (Math.round((19 * 60 + 40 + p * 740) / 5) * 5) % 1440;
    $('clock').textContent = `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const line = p < 0.26 ? 0 : p < 0.8 ? 1 : 2;
    for (let i = 0; i < lines.length; i++) lines[i].classList.toggle('on', i === line);
    // It ends on the roof of the house, wherever the drawing puts that on this screen.
    const d = dove.offsetWidth;
    const k = Math.max(w / 1400, (h * 0.62) / 560);
    const x0 = -d * 0.2;
    const x = x0 + (w - 272 * k - d * 0.54 - x0) * p;
    const roof = h - 306 * k - d * 0.84;
    const y = h * 0.42 + (roof - h * 0.42) * p * p * p - h * 0.06 * Math.sin(p * Math.PI) + h * 0.02 * Math.sin(p * 14) * (1 - p);
    dove.style.transform = `translate(${x}px,${y}px) rotate(${Math.cos(p * Math.PI) * -7}deg)`;
  };
  addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
  addEventListener('resize', draw);
  draw();
})();
