// Guarda los dibujos 2D del Modelo. Con `npm run dev` andando: node scripts/land-fighters/dibujar.mjs carpeta [navegador]
/* global process, window, Buffer, console */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const [, , out = '.', executablePath] = process.argv;
const b = await chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
p.on('console', m => m.type() === 'error' && console.log(m.text())); p.on('pageerror', e => console.log(e.message));
await p.goto('http://127.0.0.1:5173/MiniJuegos/scripts/land-fighters/dibujar.html'); await p.waitForFunction(() => window.__draw, null, { timeout: 60000 });
const { url, height, at } = await p.evaluate(() => window.__draw());
fs.writeFileSync(`${out}/modelo.png`, Buffer.from(url.split(',')[1], 'base64')); fs.writeFileSync(`${out}/modelo.json`, JSON.stringify(at)); console.log(height); await b.close();
