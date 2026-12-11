// Récepteur d'exemple pour l'application de suivi : reçoit le POST de Suivi Avis et l'écrit dans ./dernier-export.json.
// Usage : node examples/recepteur.js [port] [jeton]   puis, dans Suivi Avis > Réglages, adresse http://localhost:3000/api/avis
// À reprendre dans votre application : la route doit seulement vérifier le jeton, lire le corps JSON (schéma « suivi-avis/1 ») et mettre à jour vos dossiers.
const http = require('http'), fs = require('fs');
const PORT = +process.argv[2] || 3000, JETON = process.argv[3] || '';
http.createServer((req, res) => {
  if (req.method !== 'POST' || req.url !== '/api/avis') { res.writeHead(404); return res.end(); }
  if (JETON && req.headers.authorization !== 'Bearer ' + JETON) { res.writeHead(401); return res.end('jeton invalide'); }
  const parts = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > 50e6) req.destroy(); else parts.push(c); });
  req.on('end', () => {
    try {
      const j = JSON.parse(Buffer.concat(parts).toString('utf8'));
      if (j.schema !== 'suivi-avis/1') throw new Error('schéma inattendu : ' + j.schema);
      fs.writeFileSync('dernier-export.json', JSON.stringify(j, null, 1));
      console.log(new Date().toISOString(), j.totaux);
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
    } catch (e) { res.writeHead(400); res.end(e.message); }
  });
}).listen(PORT, '127.0.0.1', () => console.log('En écoute sur http://127.0.0.1:' + PORT + '/api/avis'));
