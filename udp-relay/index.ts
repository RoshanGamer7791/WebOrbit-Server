// UDP relay to allow the client to use UDP in Javascript by relaying it to this

import dgram, {type RemoteInfo} from "node:dgram";
const relay = dgram.createSocket("udp4");

let client: RemoteInfo;
relay.on("message", (msg: Buffer, form: RemoteInfo) => {
    if (form.port == 20014) {
        if (client) {
            relay.send(msg, client.port, client.address)
        }
    } else {
        client = form;
        relay.send(msg, 20014, "127.0.0.1")
    }
});
// IT WORKS!
relay.bind(20013, "127.0.0.1")
console.log(`Weborbit relay running on: ${20013}!` )