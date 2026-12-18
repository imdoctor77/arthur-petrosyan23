const $ = selector => document.querySelector(selector);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// iOS opens the native contact preview when the vCard is a regular link.
if (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
  document.querySelectorAll('a[type="text/vcard"]').forEach(a => a.removeAttribute('download'));
}

const header = $('.header');
const menu = $('.menu');
const links = [...document.querySelectorAll('nav a')];
function setMenu(open) {
  header.classList.toggle('expanded', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(!header.classList.contains('expanded')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && header.classList.contains('expanded')) {
    setMenu(false);
    menu.focus();
  }
});
header.addEventListener('focusout', event => {
  if (!header.contains(event.relatedTarget)) setMenu(false);
});

const copy = $('.links button');
if (navigator.clipboard) {
  copy.hidden = false;
  let clearNotice;
  copy.addEventListener('click', async () => {
    const status = $('#copy-status');
    try {
      await navigator.clipboard.writeText($('#discord').textContent);
      status.textContent = 'Имя в Discord скопировано';
    } catch {
      status.textContent = 'Выделите имя и скопируйте вручную';
    }
    clearTimeout(clearNotice);
    clearNotice = setTimeout(() => status.textContent = '', 2800);
  });
}

const story = $('.story');
const hero = $('.hero');
const pictures = [...document.querySelectorAll('.objects img')];
const controls = $('.controls');
const steps = [...controls.querySelectorAll('.track button')];
const play = $('.playback');
const last = pictures.length - 1;
let activeSection = 0;
let current = 0;
let timer;
let distance = 0;
let scrollTarget = 0;

function show(index, direction = Math.sign(index - current)) {
  if (current === index) return;
  const previous = pictures[current];
  const next = pictures[index];
  current = index;
  pictures.forEach(picture => {
    picture.getAnimations?.().forEach(animation => animation.cancel());
    picture.style.opacity = picture === next ? 1 : 0;
  });
  if (!reduceMotion.matches && next.animate) {
    previous.animate([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: 'translate(' + (-direction * 21) + '%, 7%) rotate(' + (-direction * 14) + 'deg) scale(.69)' }
    ], { duration: 510, easing: 'cubic-bezier(.42,0,.55,1)' });
    next.animate([
      { opacity: 0, transform: 'translate(' + (direction * 22) + '%, -6%) rotate(' + (direction * 15) + 'deg) scale(.78)' },
      { opacity: 1, transform: 'none' }
    ], { duration: 800, delay: 170, fill: 'backwards', easing: 'cubic-bezier(.22,.72,.19,1)' });
  }
  $('.current').textContent = String(index + 1).padStart(2, '0');
  steps.forEach((step, i) => step.setAttribute('aria-pressed', String(index === i)));
  $('#scene').textContent = (index + 1) + ' из ' + pictures.length + '. ' + steps[index].getAttribute('aria-label');
}

function stop() {
  clearInterval(timer);
  timer = null;
  play.setAttribute('aria-label', 'Воспроизвести анимацию');
  play.querySelector('use').setAttribute('href', '#play');
}

// Keep the native scroll position in sync with the controls, including after a wrap.
function select(index, direction) {
  show(index, direction);
  scrollTarget = Math.round(index * distance / last);
  if (distance) window.scrollTo({ top: scrollTarget, behavior: 'instant' });
}
function move(direction) {
  select((current + direction + pictures.length) % pictures.length, direction);
}
play.addEventListener('click', () => {
  if (timer) return stop();
  play.setAttribute('aria-label', 'Приостановить анимацию');
  play.querySelector('use').setAttribute('href', '#pause');
  move(1);
  timer = setInterval(() => move(1), 4100);
});
$('.previous').addEventListener('click', () => { stop(); move(-1); });
$('.next').addEventListener('click', () => { stop(); move(1); });
steps.forEach((step, index) => step.addEventListener('click', () => { stop(); select(index); }));
controls.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stop();
    move(event.key === 'ArrowRight' ? 1 : -1);
  }
});
document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', () => {
  stop();
  if (!distance && link.hash === '#top') show(0);
}));

function readScroll() {
  const y = window.scrollY;
  if (timer && Math.abs(y - scrollTarget) > 1) stop();
  if (distance) show(Math.max(0, Math.min(last, Math.round(y * last / distance))));
  header.classList.toggle('solid', y > distance + 10);
  const bottom = y + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const active = bottom || $('#contacts').getBoundingClientRect().top < innerHeight * .48 ? 2
    : $('#about').getBoundingClientRect().top < innerHeight * .48 ? 1 : 0;
  if (active === activeSection) return;
  activeSection = active;
  links.forEach((link, i) => {
    if (active === i) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

// Perspective projection keeps nearby motes larger and faster than distant ones.
const dust = $('.dust');
const ctx = dust.getContext('2d');
const motes = Array.from({length: 145}, () => ({
  x: Math.random() - .5, y: Math.random(), z: .4 + Math.random(),
  phase: Math.random() * Math.PI * 2
}));
let frame;
let visible = false;
let lastFrame = 0;
function drawDust(time) {
  const w = dust.width, h = dust.height;
  const size = Math.min(w, h) / 850;
  ctx.clearRect(0, 0, w, h);
  for (const p of motes) {
    const x = (.5 + (p.x + .018 * Math.sin(time * .23 + p.phase)) / p.z) * w;
    if (x < 0 || x > w) continue;
    const altitude = (p.y + time * .012 / p.z) % 1;
    const y = (1 - altitude) * h * .66;
    const light = .45 + .31 * Math.sin(time * .7 + p.phase);
    ctx.globalAlpha = light * Math.sin(altitude * Math.PI) * x / w;
    ctx.fillStyle = '#c7e5ff';
    ctx.beginPath();
    ctx.arc(x, y, Math.max(.55, size / p.z), 0, Math.PI * 2);
    ctx.fill();
  }
}
function tick(time) {
  if (time - lastFrame > 40) {
    drawDust(time / 1000);
    lastFrame = time;
  }
  frame = requestAnimationFrame(tick);
}
function refreshMotion() {
  cancelAnimationFrame(frame);
  hero.classList.toggle('away', !visible || document.hidden);
  if (!visible || document.hidden || !ctx) return;
  if (reduceMotion.matches) drawDust(0);
  else frame = requestAnimationFrame(tick);
}
function resize() {
  story.classList.toggle('active', !reduceMotion.matches && hero.offsetHeight <= innerHeight + 1);
  distance = story.offsetHeight - hero.offsetHeight;
  const ratio = Math.min(devicePixelRatio, 1.5, 1800 / dust.clientWidth);
  dust.width = Math.round(dust.clientWidth * ratio);
  dust.height = Math.round(dust.clientHeight * ratio);
  readScroll();
  refreshMotion();
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (!visible) stop();
  refreshMotion();
}).observe(hero);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop();
  refreshMotion();
});
controls.hidden = false;
window.addEventListener('scroll', readScroll, {passive: true});
window.addEventListener('resize', resize);
reduceMotion.addEventListener('change', resize);
resize();
