// UDP relay to allow the client to use UDP in Javascript by relaying it to this

import dgram, {type RemoteInfo} from "node:dgram";
const relay = dgram.createSocket("udp4");


relay.on("message", (msg: Buffer, form: RemoteInfo) => {
    if (form.port == 20014) {
        
    } else {

    }
});

console.log(`Weborbit relay running on: ${20013}!` )