// Agente Node.js para envio TCP de ZPL para impressoras Zebra
const express = require('express');
const net = require('net');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

app.post('/print', (req, res) => {
  const { zpl, ip, port } = req.body;
  if (!zpl || !ip) return res.status(400).send('ZPL e IP obrigatórios');
  const client = new net.Socket();
  client.connect(port || 9100, ip, () => {
    client.write(zpl, () => {
      client.end();
      res.send('OK');
    });
  });
  client.on('error', err => {
    res.status(500).send('Erro TCP: ' + err.message);
  });
});

const PORT = process.env.AGENT_PORT || 9200;
app.listen(PORT, () => {
  console.log('Zebra Agent rodando na porta', PORT);
});
