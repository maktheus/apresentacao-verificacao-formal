// Exporta a apresentação: um PDF por slide, um PDF completo e um vídeo (~5 min).
// Uso: node tools/export.mjs [pdf|video|all]
import puppeteer from 'puppeteer-core';
import { PDFDocument } from 'pdf-lib';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'export');
const mode = process.argv[2] || 'all';
const W = 1920, H = 1080;
const BROWSER = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const url = pathToFileURL(path.join(root, 'index.html')).href;
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(path.join(out, 'slides'), { recursive: true });

const browser = await puppeteer.launch({ executablePath: BROWSER, headless: 'new',
  args: [`--window-size=${W},${H}`, '--hide-scrollbars', '--force-device-scale-factor=1'] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H });
await page.goto(url + '#s1', { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: '.hud{display:none!important}.stage{padding:0!important}.deck{width:100vw!important}.s{font-size:1.32vw!important}' });
const total = await page.evaluate(() => S.length);

if (mode === 'pdf' || mode === 'all') {
  const merged = await PDFDocument.create();
  for (let i = 0; i < total; i++) {
    await page.evaluate(n => { go(n); S[n].querySelectorAll('[data-step]').forEach(x => x.classList.add('shown')); }, i);
    await sleep(4500); // espera as animações terminarem
    const png = await page.screenshot({ type: 'png' });
    const doc = await PDFDocument.create();
    for (const d of [doc, merged]) {
      const img = await d.embedPng(png);
      const p = d.addPage([W * 0.75, H * 0.75]);
      p.drawImage(img, { x: 0, y: 0, width: W * 0.75, height: H * 0.75 });
    }
    const name = `slide-${String(i + 1).padStart(2, '0')}.pdf`;
    fs.writeFileSync(path.join(out, 'slides', name), await doc.save());
    console.log('ok', name);
  }
  fs.writeFileSync(path.join(out, 'apresentacao-completa.pdf'), await merged.save());
  console.log('ok apresentacao-completa.pdf');
}

if (mode === 'video' || mode === 'all') {
  const DUR = 300; // segundos
  const per = DUR / total;
  await page.evaluate(() => go(0));
  await sleep(1500);
  const raw = path.join(out, 'raw.webm');
  const rec = await page.screencast({ path: raw, ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg' });
  for (let i = 0; i < total; i++) {
    const steps = await page.evaluate(n => { go(n); return S[n].querySelectorAll('[data-step]').length; }, i);
    const slot = per * 1000 / (steps + 1);
    for (let s = 0; s < steps; s++) { await sleep(slot); await page.evaluate(() => nxt()); }
    await sleep(slot);
  }
  await rec.stop();
  execFileSync(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-r', '30', '-movflags', '+faststart', path.join(out, 'apresentacao-5min.mp4')], { stdio: 'inherit' });
  fs.unlinkSync(raw);
  console.log('ok apresentacao-5min.mp4');
}
await browser.close();
