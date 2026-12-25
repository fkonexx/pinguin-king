// Складає tools/sfx/*.mp3 в один public/sounds.json
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const o = {}; for (const f of readdirSync('tools/sfx')) o[f.replace('.mp3', '')] = readFileSync('tools/sfx/' + f).toString('base64');
writeFileSync('public/sounds.json', JSON.stringify(o)); console.log(Object.keys(o).length, 'звуків');
