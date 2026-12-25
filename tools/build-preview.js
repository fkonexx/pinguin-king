// Збирає один HTML-файл для гри з ботами без сервера
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const js = (await build({ entryPoints: ['public/main.js'], bundle: true, minify: true, format: 'iife', write: false })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const css = readFileSync('public/style.css', 'utf8').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync('public/' + f).toString('base64')})`);
const snd = readFileSync('public/sounds.json', 'utf8');
const html = readFileSync('public/index.html', 'utf8').replace(/<link rel="(manifest|icon|apple-touch-icon)".*\n/g, '').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace('<script type="module" src="main.js"></script>', () => `<script>window.PREVIEW=true;window.SFX=${snd};${js}</script>`);
writeFileSync('preview.html', html); console.log('preview.html', (html.length / 1024).toFixed(0) + ' КБ');
