// Copia el juego web (../nocturno) a www/, que Capacitor empaqueta dentro del APK.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'nocturno'), dst = path.join(__dirname, 'www');
fs.rmSync(dst, { recursive: true, force: true });
for (const f of ['index.html', 'manifest.json', 'sw.js', 'js', 'lib', 'icons', 'models']) {
  const s = path.join(src, f);
  if (fs.existsSync(s)) fs.cpSync(s, path.join(dst, f), { recursive: true });
}
console.log('Juego copiado a www/');
