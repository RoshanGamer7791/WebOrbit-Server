// i thought we need a libary for that 
// im pretty sure you need libary for that
// ok then you write an exampel of how to get toml
// nah this is node.js. oh you were talking about toml
// i can prob make the server return it as a json
// return what, the toml? ye
// but do we need to expose the other information?
// like what the server info?
// yeah. I can filer the json
// but it does output json. it outputs a json string in UTF-8
// just convert it
// so should i make it?
// yes
// ok just send {"type": "GET", "request": "config"} to the UDP server for the config
const { WebSocketServer } = require("ws");
const dgram = require("node:dgram");

const port = 20013;
const host = "127.0.0.1";
const targetHost = "127.0.0.1";
const targetPort = 20014;
const maxMessage = 65000;
const maxClients = 30; // you ok?
const maxPerSecond = 240;
// yeah
// i codded some of it on my comptuer. ah
const wss = new WebSocketServer({
    host,
    port,
    maxPayload: maxMessage
});

wss.on("connection", (ws) => {
  if (wss.clients.size > maxClients) {
    ws.close(1013, "Server is full!!");
    return;
  }

  const udp = dgram.createSocket("udp4");

  let hasConnected = false;
  let isAlive = true;
  let windowStart = Date.now();
  let windowCount = 0;

  ws.on("message", (data) => {
    const now = Date.now();
    if (now - windowStart >= 1000) {
      windowStart = now;
      windowCount = 0;
    }
    windowCount++;
    if (windowCount > maxPerSecond) {
      ws.close(1008, "Too many messages!!");
      return;
    }

    const text = data.toString("utf8");

    if (!hasConnected) {
      try {
        const packet = JSON.parse(text);
        if (packet.type === "conn") {
          hasConnected = true;
        }
      } catch {
      }
    }

    udp.send(text, targetPort, targetHost);
  });

  udp.on("message", (reply) => {
    if (ws.readyState === ws.OPEN) {
        ws.send(reply.toString("utf8"))
    }
  });

  udp.on("error", () => {
    ws.close(1011, "Relay error!!")
  });

  ws.on("pong", () => {
    isAlive = true
  });

  const pinger = setInterval(() => {
    if (!isAlive) {
      ws.terminate();
      return;
    }
    isAlive = false;
    ws.ping();
  }, 30000);

  ws.on("close", () => {
    clearInterval(pinger);

    if (hasConnected) {
      const disconnect = JSON.stringify({ type: "dis" });
      udp.send(disconnect, targetPort, targetHost, () => {
        udp.close();
      });
    } else {
      udp.close();
    }
  });

  ws.on("error", () => {
    ws.terminate();
  });
});