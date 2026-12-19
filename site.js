const $ = selector => document.querySelector(selector);
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion = motionPreference.matches;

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
const controls = $('.controls');
const steps = [...controls.querySelectorAll('.track button')];
const play = $('.playback');
const canvas = $('#film');
const props = [...document.querySelectorAll('.props img')];
const identity = $('.identity');
const scrollHint = $('.scroll');
const stops = [0, .318, .661, .958];
const flightMs = 940;
const portrait = matchMedia('(max-aspect-ratio: 11/10) and (min-height: 541px), (max-width: 680px) and (orientation: portrait)');
const {clamp, ease} = Film;
let render, request, distance, current = 0, activeSection = 0;
let width, height, position = 0, target = 0, elapsed = 0, lastTime = 0, lastPaint = 0;
let playing = false, autoY = 0, visible = true;
let flightStart = 0;
let lastPosition, lastLayout;
const pointer = [0, 0], gaze = [0, 0];

function queue() {
  if (!request && visible && !document.hidden) request = requestAnimationFrame(tick);
}

function setPlayback(value) {
  playing = value;
  play.setAttribute('aria-label', value ? 'Приостановить анимацию' : 'Воспроизвести анимацию');
  play.querySelector('use').setAttribute('href', value ? '#pause' : '#play');
  queue();
}

function go(index) {
  setPlayback(false);
  if (distance) {
    window.scrollTo({top: Math.round(stops[index] * distance), behavior: 'smooth'});
  } else {
    position = target = stops[index];
    paint();
  }
}
function launch() {
  if (position >= .94) {
    position = target = 0;
    window.scrollTo({top: 0, behavior:'instant'});
  } else if (distance) target = clamp(scrollY / distance);
  autoY = scrollY;
  flightStart = performance.now() - target * flightMs;
  setPlayback(true);
}
play.addEventListener('click', () => playing ? setPlayback(false) : launch());

// Only the first forward gesture at the very top runs the full shot.
// Subsequent gestures, reverse scrolling and pinch zoom remain native.
const atStart = () => !reduceMotion && !playing && distance > 0 && scrollY <= 1;
let swipe = null;
function beginSwipe(event) {
  const point = event.touches[0];
  swipe = atStart() && event.touches.length === 1
    ? {x:point.clientX, y:point.clientY, running:false} : null;
}
function advanceSwipe(event) {
  if (!swipe || !event.cancelable || event.touches.length !== 1) return;
  const point = event.touches[0];
  const dy = swipe.y - point.clientY;
  if (!swipe.running && (dy < 0 || Math.abs(point.clientX - swipe.x) > dy)) {
    swipe = null;
    return;
  }
  event.preventDefault();
  if (!swipe.running && dy >= 10) {
    swipe.running = true;
    launch();
  }
}
let lastWheel = -Infinity;
function advanceWheel(event) {
  if (!event.cancelable || event.ctrlKey || event.deltaY <= Math.abs(event.deltaX)) return;
  const first = atStart();
  if (!first && !(playing && event.timeStamp - lastWheel < 160)) return;
  event.preventDefault();
  lastWheel = event.timeStamp;
  if (first) launch();
}
for (const area of [header, hero]) {
  area.addEventListener('touchstart', beginSwipe, {passive:true});
  area.addEventListener('touchmove', advanceSwipe, {passive:false});
  area.addEventListener('wheel', advanceWheel, {passive:false});
}
function interrupt(event) {
  if (playing && !event.defaultPrevented) setPlayback(false);
}
window.addEventListener('touchmove', interrupt, {passive:true});
window.addEventListener('wheel', interrupt, {passive:true});
steps.forEach((step, index) => step.addEventListener('click', () => go(index)));
controls.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const next = (current + (event.key === 'ArrowRight' ? 1 : -1) + steps.length) % steps.length;
    steps[next].focus({preventScroll:true});
    go(next);
  }
});
document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', () => {
  setPlayback(false);
  if (!distance && link.hash === '#top') go(0);
}));

function readScroll() {
  const y = window.scrollY;
  if (playing && Math.abs(y - autoY) > 1.5) setPlayback(false);
  if (!playing && distance) target = clamp(y / distance);
  header.classList.toggle('solid', y > distance + 8);
  const bottom = y + innerHeight >= document.documentElement.scrollHeight - 2;
  const active = bottom || $('#contacts').getBoundingClientRect().top < innerHeight * .48 ? 2
    : $('#about').getBoundingClientRect().top < innerHeight * .48 ? 1 : 0;
  if (active !== activeSection) {
    activeSection = active;
    links.forEach((link, i) => {
      if (active === i) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  queue();
}

function fallback(f) {
  // Native perspective still follows the timeline on devices with WebGL disabled.
  $('.sea').style.opacity = f.water;
  $('.board').style.opacity = f.board;
  $('.cloth').style.opacity = f.cloth;
  const keys = [f.tooth, f.ace, f.king, f.ball, f.queen];
  const amounts = [f.enamel, f.paper, f.paper, f.pool, f.chess];
  props.forEach((img,i) => {
    const [x,y,size,yaw,pitch,roll] = keys[i];
    const style = img.style;
    style.opacity = amounts[i];
    if (!amounts[i]) return;
    style.zIndex = i === 3 ? 4 : i === 0 ? 3 : i === 4 ? 0 : i;
    const turn = i === 3 ? roll + yaw : roll;
    style.transform = 'translate('+x*width+'px,'+y*height+'px) translate(-50%,-50%) perspective(1400px) scale3d('+size+','+size+','+size+') rotateZ('+turn+'rad)' +
      (i === 3 ? '' : ' rotateY('+yaw+'rad) rotateX('+pitch+'rad)');
  });
}

function paint() {
  const p = Film.cut(position), mobile = portrait.matches;
  const f = Film.compose(p, width/height, mobile, elapsed, gaze);
  if (render) {
    render(f);
  } else fallback(f);

  if (position === lastPosition && mobile === lastLayout) return;
  lastLayout = mobile;
  lastPosition = position;
  const away = ease(.026,.092,p);
  identity.inert = away > .55;
  identity.style.opacity = 1 - away;
  identity.style.visibility = away === 1 ? 'hidden' : 'visible';
  identity.style.translate = '0 ' + -away * (mobile ? 43 : 80) + 'px';
  const hint = 1 - away + ease(.91,.97,p);
  scrollHint.style.opacity = hint;
  scrollHint.inert = hint < .45;
  controls.style.left = mobile ? '' : (71.5 - 21.5 * ease(.072,.245,p)) + '%';
  const scene = p < .195 ? 0 : p < .523 ? 1 : p < .814 ? 2 : 3;
  if (scene !== current) {
    current = scene;
    $('.current').textContent = '0' + (scene + 1);
    steps.forEach((s,i) => s.setAttribute('aria-pressed',String(i===scene)));
    $('#scene').textContent = (scene+1)+' из 4. '+steps[scene].getAttribute('aria-label');
  }
  const ends = [0,.195,.523,.814,1];
  steps.forEach((step,i) => {
    const fill = Math.max(i === scene ? .14 : 0,clamp((p-ends[i])/(ends[i+1]-ends[i])));
    step.style.setProperty('--fill', (fill*100).toFixed(1)+'%');
  });
}

function tick(time) {
  request = 0;
  const dt = Math.min(playing ? 150 : 64, time - lastTime);
  lastTime = time;
  if (!visible || document.hidden) return;
  const direct = reduceMotion || playing;
  if (playing) {
    target = clamp((time - flightStart)/flightMs);
    autoY = Math.round(target*distance);
    if (distance) window.scrollTo({top:autoY,behavior:'instant'});
    if (target >= 1) setPlayback(false);
  }
  const delta = target - position;
  position += delta * (direct ? 1 : 1 - Math.exp(-dt/42));
  if (Math.abs(delta)<.00004) position = target;
  for(let i=0;i<2;i++)gaze[i] += (pointer[i]-gaze[i])*(1-Math.exp(-dt/225));
  if (!reduceMotion) elapsed += dt/1000;
  if (direct || position !== lastPosition || time-lastPaint>39) {
    paint();
    lastPaint = time;
  }
  if (!reduceMotion || playing) queue();
}

function resize() {
  const firstLayout = distance === undefined;
  story.classList.toggle('active', !reduceMotion && hero.offsetHeight <= innerHeight+1);
  hero.classList.add('ready');
  play.hidden = reduceMotion;
  if (reduceMotion) setPlayback(false);
  distance = story.offsetHeight - hero.offsetHeight;
  width = hero.clientWidth;
  height = hero.clientHeight;
  const density = Math.min(devicePixelRatio,1.8,Math.sqrt(1760000/(width*height)));
  if (canvas.width !== Math.round(width*density)) canvas.width = Math.round(width*density);
  if (canvas.height !== Math.round(height*density)) canvas.height = Math.round(height*density);
  readScroll();
  if (firstLayout || reduceMotion) position = target;
  paint();
}

async function prepare() {
  try {
    render = await Film.renderer(canvas,props);
    paint();
    hero.classList.toggle('rendering', !!render);
  } catch (error) {
    console.warn('Using native animation',error);
    render = null;
    hero.classList.remove('rendering');
  }
}
canvas.addEventListener('webglcontextlost',event=>{
  event.preventDefault();
  render=null;
  hero.classList.remove('rendering');
  paint();
});
canvas.addEventListener('webglcontextrestored',prepare);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (!visible) setPlayback(false);
  else { readScroll(); queue(); }
}).observe(hero);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setPlayback(false);
  queue();
});
hero.addEventListener('pointermove',event=>{
  if (event.pointerType!=='mouse'||reduceMotion)return;
  pointer[0]=event.clientX/width-.5;
  pointer[1]=event.clientY/height-.5;
});
hero.addEventListener('pointerleave',()=>pointer.fill(0));
controls.hidden = false;
window.addEventListener('scroll', readScroll, {passive: true});
window.addEventListener('resize', resize);
motionPreference.addEventListener('change', event => {
  reduceMotion = event.matches;
  resize();
  queue();
});
resize();
prepare();
