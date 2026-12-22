// Lager regelvideoen: golfballen forklarer pubgolf på rundt 45 sekunder.
// Tegner dev/regelvideo.html bilde for bilde, legger på lyd og skriver
//   regler.mp4             720x1280, den appen spiller av
//   regler.jpg og regler-liten.jpg  første bilde og bildet på knappen
//   dev/out/regler-1080.mp4 1080x1920, til deling
// Kjør: node dev/regelvideo.js   (trenger ffmpeg og Playwright)
const { chromium } = require(process.env.PW || "playwright");
const { spawn, spawnSync } = require("child_process"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, ".."), out = path.join(__dirname, "out"), FPS = 30, SR = 44100;
fs.mkdirSync(out, { recursive: true });

// ---------- the voice ----------
// One clip per scene in dev/stemme/1.wav … 9.wav (any format ffmpeg reads). Each line starts just after the camera pan,
// a scene grows if its line needs more room, and the ball's mouth follows the loudness of the voice.
const VOICE_IN = .4, VOICE_TAIL = .7;
const decode = f => { const r = spawnSync("ffmpeg", ["-loglevel", "error", "-i", f, "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  const b = r.stdout; return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
function loadVoice() {
  const dir = path.join(__dirname, "stemme"), clips = [];
  for (let i = 1; i <= 9; i++) { const f = ["wav", "m4a", "mp3"].map(e => path.join(dir, `${i}.${e}`)).find(fs.existsSync); clips.push(f ? decode(f) : null); }
  return clips.some(Boolean) ? clips : null;
}
function voiceTiming(clips, baseDurs) {
  const durs = baseDurs.map((d, i) => clips[i] ? Math.max(d, VOICE_IN + clips[i].length / SR + VOICE_TAIL) : d);
  const starts = []; let acc = 0; for (const d of durs) { starts.push(acc); acc += d; }
  // loudness per video frame, smoothed and scaled so normal speech opens the mouth about halfway
  const n = Math.ceil(acc * 30), talk = new Array(n).fill(0);
  clips.forEach((c, i) => { if (!c) return; const at = starts[i] + VOICE_IN, per = SR / 30; let peak = 1e-6; const rms = [];
    for (let k = 0; k * per < c.length; k++) { let e = 0, m = 0; for (let j = Math.floor(k * per); j < Math.min(c.length, (k + 1) * per); j++) { e += c[j] * c[j]; m++; } const v = Math.sqrt(e / Math.max(1, m)); rms.push(v); peak = Math.max(peak, v); }
    rms.forEach((v, k) => { const fi = Math.round(at * 30) + k; if (fi < n) talk[fi] = Math.min(1, Math.max(0, (v / peak - .08) / .6)); }); });
  for (let k = 1; k < n; k++) talk[k] = Math.max(talk[k], talk[k - 1] * .55); // a mouth closes a little slower than it opens
  return { durs, starts, total: acc, talk };
}

// ---------- sound ----------
function sound(total, starts, clips) {
  const n = Math.ceil(total * SR), L = new Float32Array(n), R = new Float32Array(n);
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const add = (t0, len, fn, gain = 1, pan = 0) => { const a = Math.floor(t0 * SR), m = Math.floor(len * SR);
    for (let i = 0; i < m && a + i < n; i++) { const v = fn(i / SR) * gain; L[a + i] += v * (1 - Math.max(0, pan)); R[a + i] += v * (1 + Math.min(0, pan)); } };
  const env = (t, at, dec) => (t < at ? t / at : Math.exp(-(t - at) / dec));
  const mallet = (t0, freq, g = .2, dec = .35) => add(t0, dec * 5, t => (Math.sin(2 * Math.PI * freq * t) + .25 * Math.sin(2 * Math.PI * freq * 4 * t) * Math.exp(-t / .03) + .1 * Math.sin(2 * Math.PI * freq * 10 * t) * Math.exp(-t / .008)) * env(t, .003, dec), g);
  const tock = (t0, freq = 220, g = .5) => add(t0, .25, t => Math.sin(2 * Math.PI * freq * (1 + 2 * Math.exp(-t / .01)) * t) * env(t, .002, .05), g);
  const pop = (t0, g = .4) => add(t0, .2, t => Math.sin(2 * Math.PI * (300 + 900 * Math.min(1, t / .04)) * t) * env(t, .002, .04), g);
  const noise = (t0, len, g, shape, lp = .2) => { let y = 0; add(t0, len, t => (y += (rnd() - y) * lp, y * shape(t)), g); };
  const whoosh = (t0, g = .5) => noise(t0, .45, g, t => Math.sin(Math.PI * Math.min(1, t / .4)) ** 2, .08);
  const thud = (t0, g = .9) => { add(t0, .4, t => Math.sin(2 * Math.PI * (70 + 80 * Math.exp(-t / .03)) * t) * env(t, .002, .12), g); noise(t0, .12, g * .5, t => Math.exp(-t / .02), .5); };
  // a sip through the straw: soft airy noise and a few small bubbles rising in pitch
  const slurp = (t0, g = .3) => { noise(t0, .38, g * .6, t => Math.sin(Math.PI * Math.min(1, t / .36)) ** 2, .05);
    for (let j = 0; j < 4; j++) add(t0 + .05 + j * .07, .08, t => Math.sin(2 * Math.PI * (420 + j * 90 + 2400 * t) * t) * env(t, .004, .02), g * .5); };
  const splash = (t0, g = .5) => noise(t0, .7, g, t => env(t, .01, .18), .6);
  const clink = (t0, g = .25) => [2093, 3136, 4186].forEach((fq, i) => add(t0, 1.2, t => Math.sin(2 * Math.PI * fq * t) * env(t, .001, .25 - i * .06), g / (i + 1)));
  // a phone buzzing on the table: a low hum in short pulses, with a soft attack so it doesn't click
  const buzz = (t0, len, g = .25) => add(t0, len, t => (Math.sin(2 * Math.PI * 175 * t) + .3 * Math.sin(2 * Math.PI * 350 * t)) * Math.max(0, Math.sin(t * 2 * Math.PI * 5)) ** .5 * Math.min(1, t / .02, (len - t) / .05), g);
  const shutter = t0 => { noise(t0, .06, .7, t => Math.exp(-t / .01), .9); noise(t0 + .09, .06, .6, t => Math.exp(-t / .012), .9); };
  const chime = (t0, notes, g = .22, gap = .09) => notes.forEach((fq, i) => mallet(t0 + i * gap, fq, g, .5));

  const lines = (clips || []).map((c, i) => c && [starts[i] + VOICE_IN - .15, starts[i] + VOICE_IN + c.length / SR + .2]).filter(Boolean);
  const speaking = t => lines.some(([a, b]) => t > a && t < b);
  // quiet marimba under it all, softer while the ball talks: C, Am, F, G, two bars each, 112 bpm in eighths
  const beat = 60 / 112 / 2, chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
  for (let k = 0, t = 0; t < total - 1.2; k++, t += beat) {
    const bar = Math.floor(k / 8), ch = chords[Math.floor(bar / 1) % 4], step = k % 8, pat = [0, 1, 2, 1, 0, 2, 1, 2];
    const fade = Math.min(1, t / 1.5) * Math.min(1, (total - 1.2 - t) / 2) * (speaking(t) ? .45 : 1);
    mallet(t, ch[pat[step]] * (step === 0 ? 1 : 2), (step === 0 ? .1 : .06) * fade, .22);
    if (step === 0 || step === 4) mallet(t, ch[0] / 2, .12 * fade, .4);
  }
  const s = starts;
  s.slice(1, -1).forEach(t => whoosh(t - .05, .18));
  // 1 intro
  pop(s[0] + 1.05); whoosh(s[0] + 1.2, .35); tock(s[0] + 1.95, 180);
  // 2 holes: one landing per green, a little higher each time
  [1.9, 3.2, 4.5].forEach((d, i) => { whoosh(s[1] + d - .9, .2); tock(s[1] + d, 200 + i * 40); });
  // 3 par: three sips and a birdie
  [1.1, 1.8, 2.5].forEach(d => slurp(s[2] + d));
  chime(s[2] + 3.0, [523.3, 659.3, 784, 1046.5]);
  // 4 penalties
  clink(s[3] + .85); splash(s[3] + 1.0); thud(s[3] + 1.5); buzz(s[3] + 3.0, .6); thud(s[3] + 3.25);
  // 5 challenge
  whoosh(s[4] + .1, .4); pop(s[4] + 1.2, .3); clink(s[4] + 1.35, .2); pop(s[4] + 2.0, .3); clink(s[4] + 2.15, .22); thud(s[4] + 2.95, .8); chime(s[4] + 3.1, [659.3, 784], .16);
  // 6 duel
  pop(s[5] + .55); for (let i = 1; i <= 5; i++) tock(s[5] + 1.2 + i / 5.4 * 2.2, 300 + i * 30, .25); thud(s[5] + 3.85); chime(s[5] + 3.9, [523.3, 784], .16);
  // 7 team photo
  shutter(s[6] + 1.55); whoosh(s[6] + 1.9, .3); [2.95, 3.25, 3.55].forEach((d, i) => pop(s[6] + d, .3 + i * .03)); thud(s[6] + 4.0, .7);
  // 8 podium
  whoosh(s[7] + .1, .3); [1.4, 1.75, 2.1].forEach((d, i) => tock(s[7] + d, 180 + i * 50)); chime(s[7] + 2.4, [523.3, 659.3, 784, 1046.5, 1318.5], .2, .08);
  mallet(s[7] + 3.75, 392, .16, .4); mallet(s[7] + 4.0, 349.2, .16, .4); mallet(s[7] + 4.25, 311.1, .16, .7);
  // 9 outro
  whoosh(s[8], .35); chime(s[8] + .35, [261.6, 329.6, 392, 523.3], .2, .05); pop(s[8] + 1.65, .25);

  // the voice on top, with the music ducked under it
  if (clips) clips.forEach((c, i) => { if (!c) return; const a = Math.floor((starts[i] + VOICE_IN) * SR);
    for (let j = 0; j < c.length && a + j < n; j++) { L[a + j] += c[j] * .9; R[a + j] += c[j] * .9; } });
  // soft limiter, then 16-bit stereo WAV
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(Math.tanh(L[i] * .9) * 30000), 44 + i * 4); buf.writeInt16LE(Math.round(Math.tanh(R[i] * .9) * 30000), 46 + i * 4); }
  return buf;
}

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on("pageerror", e => { console.error(e); process.exit(1); });
  const clips = loadVoice();
  if (clips) { // find the scenes' own lengths first, then hand the page the longer ones and the mouth movements
    const p0 = await b.newPage(); await p0.goto("file://" + path.join(__dirname, "regelvideo.html"));
    const base = await p0.evaluate(() => STARTS.map((s, i, a) => (a[i + 1] ?? TOTAL) - s)); await p0.close();
    const v = voiceTiming(clips, base); console.log("stemme:", v.durs.map(d => d.toFixed(1)).join(" "), "=", v.total.toFixed(1), "s");
    await p.addInitScript(([d, t]) => { window.DURS = d; window.TALK_DATA = t; }, [v.durs, v.talk]);
  }
  await p.goto("file://" + path.join(__dirname, "regelvideo.html")); await p.evaluate(() => document.fonts.ready);
  const { total, starts } = await p.evaluate(() => ({ total: TOTAL, starts: STARTS }));
  fs.writeFileSync(path.join(out, "regler.wav"), sound(total, starts, clips));
  const big = path.join(out, "regler-1080.mp4");
  const ff = spawn("ffmpeg", ["-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-i", path.join(out, "regler.wav"),
    "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", big], { stdio: ["pipe", "inherit", "inherit"] });
  const frames = Math.round(total * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate(t => render(t), i / FPS);
    const jpg = await p.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(`${i}/${frames}`);
  }
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); await b.close();
  // the app's copy: smaller, and the first frame as a poster
  await new Promise(r => spawn("ffmpeg", ["-loglevel", "error", "-y", "-i", big, "-vf", "scale=720:1280:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", path.join(root, "regler.mp4")], { stdio: "inherit" }).on("close", r));
  await new Promise(r => spawn("ffmpeg", ["-loglevel", "error", "-y", "-ss", "2.9", "-i", big, "-frames:v", "1", "-vf", "scale=720:1280", "-q:v", "4", path.join(root, "regler.jpg")], { stdio: "inherit" }).on("close", r));
  // the small picture on the button: the ball with its straw, after the birdie
  await new Promise(r => spawn("ffmpeg", ["-loglevel", "error", "-y", "-ss", String(starts[2] + 4.2), "-i", big, "-frames:v", "1", "-vf", "crop=600:800:400:960,scale=162:216:flags=lanczos", "-q:v", "3", path.join(root, "regler-liten.jpg")], { stdio: "inherit" }).on("close", r));
  console.log("ferdig:", big, "regler.mp4", "regler.jpg", "regler-liten.jpg");
})();
