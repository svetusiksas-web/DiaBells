const NOTES = [
  {name:'До',pitch:'C4',freq:261.63,color:'#e95745',dark:'#9f2e27',light:'#ff9b88'},
  {name:'Ре',pitch:'D4',freq:293.66,color:'#ef8d35',dark:'#a8521c',light:'#ffc078'},
  {name:'Ми',pitch:'E4',freq:329.63,color:'#e8be35',dark:'#9f7910',light:'#ffe982'},
  {name:'Фа',pitch:'F4',freq:349.23,color:'#60ad63',dark:'#34733a',light:'#9de29f'},
  {name:'Соль',pitch:'G4',freq:392,color:'#48a9bf',dark:'#287587',light:'#93ddec'},
  {name:'Ля',pitch:'A4',freq:440,color:'#477dcc',dark:'#2c5293',light:'#8eb4ef'},
  {name:'Си',pitch:'B4',freq:493.88,color:'#8a63bd',dark:'#583985',light:'#c5a5ea'},
  {name:'До',pitch:'C5',freq:523.25,color:'#e95745',dark:'#9f2e27',light:'#ff9b88'}
];


const SONGS = {
  'jingle-bells': {title:'Jingle Bells', path:'melodies/jingle-bells-arrangement/'},
  'home-alone': {title:'Один дома', path:'melodies/home-alone/'},
  'little-christmas-tree': {title:'Маленькой ёлочке', path:'melodies/little-christmas-tree/', scoreVersion:2}
};
let DATA_PATH = SONGS['jingle-bells'].path, loadVersion = 0;
let EVENTS = [], SCORE_DURATION = 36, TOTAL = 36, SCORE_METER = {beats:4, beatType:4};
const track = new Audio(DATA_PATH + 'full.mp3');
track.preload = 'metadata';
let audioCtx, master, playing = false, pausedAt = 0, raf = 0, mode = 'listen', ready = false;
let scoreWidth = 0;
const SCALE = 100, START = 160;

function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    master = audioCtx.createGain(); master.gain.value = .9; master.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
function bellTone(note) {
  ensureAudio(); const t = audioCtx.currentTime, gain = audioCtx.createGain();
  gain.connect(master);
  gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(.32, t + .012);
  gain.gain.exponentialRampToValueAtTime(.0001, t + 2.5);
  [1, 2.01, 3.98].forEach((ratio, i) => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = i === 0 ? 'sine' : 'triangle'; o.frequency.value = note.freq * ratio;
    g.gain.value = [1, .22, .07][i]; o.connect(g).connect(gain); o.start(t); o.stop(t + 2.6);
  });
}
function clickBell(index) {
  const note = NOTES[index]; if (!note) return;
  bellTone(note);
  document.querySelectorAll('.bell[data-note="' + note.pitch + '"]').forEach(el => {
    el.classList.remove('pressed'); void el.offsetWidth; el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 430);
  });
}
function createBells() {
  document.querySelectorAll('[data-bells]').forEach(row => {
    row.innerHTML = NOTES.map((n, i) => '<div class="bell-wrap" style="--color:' + n.color + ';--dark:' + n.dark + ';--light:' + n.light + '"><button class="bell" data-note="' + n.pitch + '" data-index="' + i + '" aria-label="' + n.name + ', ' + n.pitch + '"><span class="shine"></span></button><strong>' + n.name + (i === 0 ? '¹' : i === 7 ? '²' : '') + '</strong><small>' + n.pitch + '</small></div>').join('');
  });
}
document.addEventListener('pointerdown', e => {
  const bell = e.target.closest('.bell'); if (bell) clickBell(+bell.dataset.index);
});
document.addEventListener('keydown', e => {
  if (/^[1-8]$/.test(e.key) && !e.repeat) clickBell(+e.key - 1);
});
document.querySelectorAll('[data-screen]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.melody) loadMelody(b.dataset.melody);
  show(b.dataset.screen);
}));
function show(id) {
  stop(); document.querySelectorAll('.screen').forEach(s => s.classList.toggle('is-active', s.id === id));
  window.scrollTo(0, 0); if (id === 'melody') moveScore(pausedAt);
}
function drawScore() {
  const svg = document.querySelector('#score'), NS = 'http://www.w3.org/2000/svg';
  EVENTS.forEach((event, i) => {
    if (i === 0) { event.x = START; return; }
    const previous = EVENTS[i - 1];
    const spacing = Math.max(75, (event.time - previous.time) * SCALE);
    event.x = previous.x + spacing + (event.measure !== previous.measure ? 32 : 0);
  });
  const last = EVENTS[EVENTS.length - 1];
  scoreWidth = last.x + Math.max(75, (SCORE_DURATION - last.time) * SCALE) + 400;
  svg.setAttribute('viewBox', '0 0 ' + scoreWidth + ' 245');
  svg.setAttribute('preserveAspectRatio', 'xMinYMin meet');
  svg.style.width = scoreWidth + 'px'; svg.innerHTML = '';
  for (let l = 0; l < 5; l++) {
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', 0); line.setAttribute('x2', scoreWidth);
    line.setAttribute('y1', 72 + l * 19); line.setAttribute('y2', 72 + l * 19);
    line.setAttribute('stroke', '#92908b'); line.setAttribute('stroke-width', '1.4'); svg.appendChild(line);
  }
  const clef = document.createElementNS(NS, 'text');
  clef.textContent = '𝄞'; clef.setAttribute('x', 30); clef.setAttribute('y', 151);
  clef.setAttribute('font-size', '88'); clef.setAttribute('font-family', 'serif'); svg.appendChild(clef);
  const meter = document.createElementNS(NS, 'text');
  meter.textContent = SCORE_METER.beats; meter.setAttribute('x', 105); meter.setAttribute('y', 108);
  meter.setAttribute('font-size', '34'); meter.setAttribute('font-weight', 'bold'); svg.appendChild(meter);
  const meter2 = meter.cloneNode(true); meter2.textContent = SCORE_METER.beatType; meter2.setAttribute('y', 145); svg.appendChild(meter2);
  EVENTS.forEach((event, i) => {
    if (i === 0 || event.measure === EVENTS[i - 1].measure) return;
    const bar = document.createElementNS(NS, 'line');
    const x = event.x - 35;
    bar.setAttribute('x1', x); bar.setAttribute('x2', x);
    bar.setAttribute('y1', 72); bar.setAttribute('y2', 148);
    bar.setAttribute('stroke', '#92908b'); bar.classList.add('measure-bar'); svg.appendChild(bar);
  });
  // Use the original score's beam groups; isolated eighth notes keep their flags.
  const pitchY = pitch => 167 - NOTES.findIndex(note => note.pitch === pitch) * 9.5;
  const beamed = new Map();
  EVENTS.forEach((event, index) => {
    if (event.beam !== 'begin') return;
    const members = [index];
    let next = index + 1;
    while (next < EVENTS.length && ['continue', 'end'].includes(EVENTS[next].beam)) {
      members.push(next);
      if (EVENTS[next++].beam === 'end') break;
    }
    if (members.length < 2 || EVENTS[members[members.length - 1]].beam !== 'end') return;
    const first = EVENTS[members[0]], last = EVENTS[members[members.length - 1]];
    const direction = first.stem || (members.reduce((sum, i) => sum + pitchY(EVENTS[i].pitch), 0) / members.length < 110 ? 'down' : 'up');
    const stemX = direction === 'up' ? 10 : -10;
    const firstY = pitchY(first.pitch), lastY = pitchY(last.pitch);
    const slope = Math.max(-12, Math.min(12, lastY - firstY));
    const beamY = direction === 'up' ? Math.min(firstY, lastY) - 53 : Math.max(firstY, lastY) + 53;
    const startY = beamY - Math.min(0, slope), endY = startY + slope;
    const startX = first.x + stemX, endX = last.x + stemX;
    const gradient = document.createElementNS(NS, 'linearGradient');
    const gradientId = 'beam-gradient-' + index;
    gradient.id = gradientId;
    gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
    gradient.setAttribute('x1', startX); gradient.setAttribute('x2', endX);
    gradient.setAttribute('y1', startY); gradient.setAttribute('y2', endY);
    members.forEach((i, position) => {
      const stop = document.createElementNS(NS, 'stop');
      stop.setAttribute('offset', (EVENTS[i].x - first.x) / (last.x - first.x) * 100 + '%');
      stop.setAttribute('stop-color', NOTES.find(note => note.pitch === EVENTS[i].pitch).color);
      gradient.appendChild(stop);
      beamed.set(i, {direction, stemX, endY: startY + (endY - startY) * (EVENTS[i].x - first.x) / (last.x - first.x)});
    });
    svg.appendChild(gradient);
    const beam = document.createElementNS(NS, 'line');
    beam.setAttribute('x1', startX); beam.setAttribute('x2', endX);
    beam.setAttribute('y1', startY); beam.setAttribute('y2', endY);
    beam.setAttribute('stroke', 'url(#' + gradientId + ')'); beam.setAttribute('stroke-width', '6');
    beam.classList.add('note-beam'); svg.appendChild(beam);
  });
  EVENTS.forEach((ev, i) => {
    const x = ev.x, group = document.createElementNS(NS, 'g');
    group.dataset.event = i; group.setAttribute('transform', 'translate(' + x + ',0)');
    if (!ev.pitch) {
      if (ev.type === 'quarter') {
        group.innerHTML = '<path class="rest-quarter" d="M-3 84 L6 95 L1 100 L8 109 L1 117 C-3 120 -4 124 -2 127 C-6 125 -8 121 -6 117 L-2 110 L-8 103 L-3 97 L-9 90 Z" fill="#40464c"/>';
      } else if (ev.type === 'half') {
        group.innerHTML = '<rect class="rest-half" x="-9" y="103" width="18" height="7" fill="#40464c"/>';
      } else {
        group.innerHTML = '<rect class="rest-whole" x="-9" y="91" width="18" height="7" fill="#40464c"/>';
      }
    } else {
      const n = NOTES.find(v => v.pitch === ev.pitch);
      if (!n) return;
      const y = 167 - NOTES.findIndex(v => v.pitch === ev.pitch) * 9.5;
      const ledger = ev.pitch === 'C4' ? '<line x1="-17" y1="' + y + '" x2="17" y2="' + y + '" stroke="#30363b" stroke-width="1.8"/>' : '';
      const hollow = ev.type === 'whole' || ev.type === 'half';
      const beam = beamed.get(i);
      const direction = beam ? beam.direction : (y <= 110 ? 'down' : 'up');
      const stemX = direction === 'up' ? 10 : -10;
      const stemEnd = beam ? beam.endY : y + (direction === 'up' ? -53 : 53);
      const stemStart = y + (direction === 'up' ? -1 : 1);
      const stem = ev.type === 'whole' ? '' : '<line class="note-stem" x1="' + stemX + '" y1="' + stemStart + '" x2="' + stemX + '" y2="' + stemEnd + '" stroke="' + n.color + '" stroke-width="3"/>';
      const flag = ev.type === 'eighth' && !beam ? '<path class="note-flag" d="M' + stemX + ' ' + stemEnd + (direction === 'up' ? ' q20 10 10 27 q1 -13 -10 -15' : ' q20 -10 10 -27 q1 13 -10 15') + '" fill="' + n.color + '"/>' : '';
      const dot = ev.dot ? '<circle cx="20" cy="' + (y - 3) + '" r="3" fill="' + n.color + '"/>' : '';
      group.innerHTML = ledger + '<ellipse cx="0" cy="' + y + '" rx="11" ry="7" transform="rotate(-18 0 ' + y + ')" fill="' + (hollow ? 'none' : n.color) + '" stroke="' + n.color + '" stroke-width="3"/>' + stem + flag + dot + '<text x="-15" y="220" font-size="15" font-weight="700" fill="' + n.color + '">' + n.name + '</text>';
    }
    svg.appendChild(group);
  });
}
function highlight(index) {
  document.querySelectorAll('#score g[data-event]').forEach(g => {
    const i = +g.dataset.event;
    g.classList.toggle('current-note', i === index);
    g.style.opacity = i < index ? '.55' : '1';
  });
  const pitch = index >= 0 && playing ? EVENTS[index].pitch : null;
  document.querySelectorAll('#melody .bell').forEach(b => b.classList.toggle('cue', !!pitch && b.dataset.note === pitch));
}
function moveScore(time) {
  const shell = document.querySelector('.score-shell');
  const line = shell.querySelector('.now-line');
  let position = START;
  if (EVENTS.length) {
    const t = Math.max(0, Math.min(time, SCORE_DURATION));
    const nextIndex = EVENTS.findIndex(event => event.time > t);
    const previous = nextIndex < 0 ? EVENTS[EVENTS.length - 1] : EVENTS[Math.max(0, nextIndex - 1)];
    const next = nextIndex < 0
      ? { time: SCORE_DURATION, x: scoreWidth - 400 }
      : EVENTS[nextIndex];
    const span = next.time - previous.time;
    position = span > 0 ? previous.x + (next.x - previous.x) * (t - previous.time) / span : previous.x;
  }
  const svg = document.querySelector('#score');
  const scale = shell.querySelector('.score-viewport').clientHeight / 245;
  svg.style.width = scoreWidth * scale + 'px';
  const offset = line.offsetLeft - position * scale;
  svg.style.transform = 'translateX(' + offset + 'px)';
}
function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function updateTime(t) {
  document.querySelector('#currentTime').textContent = formatTime(t);
  document.querySelector('#totalTime').textContent = formatTime(TOTAL);
  document.querySelector('#progress').style.width = (TOTAL ? Math.min(100, t / TOTAL * 100) : 0) + '%';
}
function tick() {
  const t = playing ? track.currentTime : pausedAt;
  moveScore(t); updateTime(t);
  let index = EVENTS.findIndex(e => t >= e.time && t < e.time + e.duration);
  highlight(index);
  if (playing) raf = requestAnimationFrame(tick);
}
function updateButton() {
  const b = document.querySelector('#togglePlayback');
  b.querySelector('span').textContent = playing ? 'Ⅱ' : '▶';
  b.querySelector('b').textContent = playing ? 'Пауза' : 'Воспроизвести';
}
async function play() {
  if (!ready) return;
  try {
    if (pausedAt >= TOTAL - .05) pausedAt = 0;
    track.currentTime = pausedAt; await track.play(); playing = true;
    document.querySelector('#playback-status').textContent = '';
    updateButton(); tick();
  } catch (error) {
    playing = false; updateButton();
    document.querySelector('#playback-status').textContent = 'Не удалось воспроизвести запись. Проверьте, что приложение открыто через сервер.';
  }
}
function pause() {
  if (!playing) return;
  pausedAt = track.currentTime; track.pause(); playing = false;
  cancelAnimationFrame(raf); highlight(-1); updateButton(); moveScore(pausedAt); updateTime(pausedAt);
}
function stop() {
  track.pause(); playing = false; pausedAt = 0; try { track.currentTime = 0; } catch {}
  cancelAnimationFrame(raf); highlight(-1); moveScore(0); updateTime(0); updateButton();
}
document.querySelector('#togglePlayback').addEventListener('click', () => playing ? pause() : play());
document.querySelector('#restart').addEventListener('click', () => { const was = playing; stop(); if (was) play(); });
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
  if (mode === b.dataset.mode) return;
  const was = playing, position = playing ? track.currentTime : pausedAt;
  track.pause(); playing = false; cancelAnimationFrame(raf); mode = b.dataset.mode; pausedAt = position;
  track.src = DATA_PATH + (mode === 'listen' ? 'full.mp3' : 'minus.mp3'); track.load();
  document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('active', x === b));
  highlight(-1); updateButton(); if (was) play();
}));
track.addEventListener('loadedmetadata', () => {
  if (Number.isFinite(track.duration)) TOTAL = track.duration;
  updateTime(playing ? track.currentTime : pausedAt);
});
track.addEventListener('ended', () => stop());
track.addEventListener('error', () => {
  playing = false; cancelAnimationFrame(raf); updateButton(); highlight(-1);
  document.querySelector('#playback-status').textContent = 'Не удалось загрузить аудиозапись.';
});
window.addEventListener('resize', () => moveScore(playing ? track.currentTime : pausedAt));
createBells(); updateTime(0);
async function loadMelody(id) {
  const song = SONGS[id];
  if (!song) return;
  const version = ++loadVersion;
  stop(); ready = false; EVENTS = []; SCORE_DURATION = 0; TOTAL = 0;
  DATA_PATH = song.path;
  document.querySelector('#melody-title').textContent = song.title;
  document.querySelector('#score').setAttribute('aria-label', 'Нотная строка мелодии ' + song.title);
  document.querySelector('#score').innerHTML = '';
  document.querySelector('#togglePlayback').disabled = true;
  document.querySelector('#playback-status').textContent = '';
  track.src = DATA_PATH + (mode === 'listen' ? 'full.mp3' : 'minus.mp3');
  track.load(); updateTime(0);
  try {
    const response = await fetch(song.path + 'score.json' + (song.scoreVersion ? '?v=' + song.scoreVersion : ''));
    if (!response.ok) throw new Error('Score unavailable');
    const score = await response.json();
    if (version !== loadVersion) return;
    EVENTS = score.events; SCORE_DURATION = score.duration; SCORE_METER = score.meter || {beats:4, beatType:4}; TOTAL = score.duration; ready = true;
    if (Number.isFinite(track.duration)) TOTAL = track.duration;
    drawScore(); moveScore(0); updateTime(0);
    document.querySelector('#togglePlayback').disabled = false;
  } catch (error) {
    if (version !== loadVersion) return;
    document.querySelector('#playback-status').textContent = 'Не удалось загрузить ноты. Откройте приложение через локальный сервер.';
  }
}
loadMelody('jingle-bells');
const fullscreenButton = document.querySelector('#fullscreenToggle');
const fullscreenStatus = document.querySelector('#fullscreenStatus');
let fullscreenStatusTimer;
function fullscreenActive() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function updateFullscreenButton() {
  const active = fullscreenActive();
  const label = active ? 'Выйти из полноэкранного режима' : 'Открыть на весь экран';
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.setAttribute('title', label);
  fullscreenButton.setAttribute('aria-pressed', String(active));
  fullscreenButton.classList.toggle('is-fullscreen', active);
  moveScore(playing ? track.currentTime : pausedAt);
}
fullscreenButton.addEventListener('click', async () => {
  try {
    if (fullscreenActive()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (!exit) throw new Error('Fullscreen unavailable');
      await exit.call(document);
    } else {
      const root = document.documentElement;
      const enter = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!enter) throw new Error('Fullscreen unavailable');
      await enter.call(root);
    }
    fullscreenStatus.textContent = '';
  } catch (error) {
    fullscreenStatus.textContent = 'Полноэкранный режим недоступен в этом браузере.';
    clearTimeout(fullscreenStatusTimer);
    fullscreenStatusTimer = setTimeout(() => { fullscreenStatus.textContent = ''; }, 5000);
  }
});
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('webkitfullscreenchange', updateFullscreenButton);