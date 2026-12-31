(() => {
  let multiplayerOpen = false;
  let connectionIP = "wss://weborbit.kyos.fun/server"
  let socket;
  let username = "Herro";
  // The server only accepts string so for randomly generated usernames we do this
  const isConnected = () => socket?.readyState === WebSocket.OPEN;
  let otherRockets = [];
  let nameChecked = false;
  const stacks = new Map();

  function buildStack(parts) {
    const key = JSON.stringify(parts);

    if (stacks.has(key)) {
      return stacks.get(key);
    }

    const saved = { parts: vab.parts, drag: vab.drag, snap: vab.snap };
    let stack = null;

    craftLoad({ format: "xopernicus-craft", parts: parts }, true);

    if (vab.parts !== saved.parts) {
      stack = stackSnapshot();
      fillTanks(stack, 1);
    }

    vab.parts = saved.parts;
    vab.drag = saved.drag;
    vab.snap = saved.snap;
    stacks.set(key, stack);
    return stack;
  }

  let mStyle = {
    baseColor: "#00b4d8"
  }
  
  let mStyleDanger = {
    baseColor: "#ff3b3b"
  }

  addHook("draw:absolute", () => {
    if (!isConnected()) return;
    if (!inMainMenu) return;

    if (inCreditsMenu || inModLoaderMenu) return;
    if (inFeaturedModsMenu || inKeyBindsMenu) return;

    
    GUIAPI.button(
      width * 0.08,
      height * 0.32 + 70,
      260,
      56,
      { id: "mp-disconnect", ...mStyle },
      "Connected to server: Disconnect",
    );
  });

  // This hooks onto the main menu buttons and adds the multiplayer button
  addHook("menu:buttons", (buttons) => {
    let shown = buttons;

    if (isConnected()) {
      shown = buttons.filter((b) => b.id !== "menu-world");
      shown = shown.filter((b) => b.id !== "menu-modloader");
      shown = shown.filter((b) => b.id !== "menu-featured-mods");
      shown = shown.map((b) =>
        b.id === "menu-career" ? { ...b, label: "Play Server World" } : b,
      );
    }

    return [...shown, { id: "menu-multiplayer", label: "Multiplayer", style: mStyle }];
  });

  addHook("ui:click", (value, { button }) => {
    if (button.id === "menu-multiplayer") {
      multiplayerOpen = true;
      return false;
    }
    if (button.id === "mp-close") {
      multiplayerOpen = false;
      return false;
    }
    if (button.id === "mp-ip") {
      const ip = prompt("Enter domain or IP: ", connectionIP);
      if (ip) connectionIP = ip;
    }
    if (button.id === "mp-username") {
      const userp = prompt("Enter new username: ", username);
      if (userp) username = userp;
    }
    if (button.id === "mp-disconnect") {
      socket?.close();
      return false;
    }
    if (button.id === "mp-connect") {
      socket?.close();
      try {
        socket = new WebSocket(connectionIP);
      } catch (err) {
        console.log("Bad address", connectionIP, err.message);
        return;
      }
      socket.onopen = () => {
        socket.send(JSON.stringify({ type: "conn" }));
        socket.send(JSON.stringify({ type: "GET", request: "server_info" }));
      };
      socket.onmessage = (event) => {
        const reply = JSON.parse(event.data);

        if (reply.rocket_data) {
          if (!nameChecked) {
            nameChecked = true;

            if (reply.rocket_data.some((other) => other.user === username)) {
              alert("username taken!");
              socket.close();
              return;
            }
          }

          otherRockets = reply.rocket_data.filter((other) => other.user !== username);
        } else if (reply.type !== "ACK" || reply.data) {
          console.log(reply);
        }
      };

      socket.onclose = (event) => {
        console.log("closed", event.code, event.reason);
        otherRockets = [];
        nameChecked = false;
      };
    }
  }); // you should finish the relay at some point

  addHook("mp:username", () => username);

  addHook("rocket:launched", ({ rocket }) => {
    const craft = craftData();
    rocket.netParts = craft.parts;
  });

  // Every frame (so 60 times) 
  // send the rocket to the server
  addHook("frame:start", () => {
    if (!isConnected()) {
      return;
    }

    socket.send(JSON.stringify({ type: "GET", request: "rocket_data" }));

    const myRocket = rockets.find(
      (rocket) => rocket.id === target
    );

    if (!myRocket || !myRocket.netParts) {
      return;
    }

    const myBody = getBody(myRocket.parentBody);

    const position = {
      x: myRocket.pos.x - myBody.pos.x,
      y: myRocket.pos.y - myBody.pos.y,
      z: myRocket.angle,
      body: myRocket.parentBody,
    };

    const rocketData = {
      user: username,
      pos: position,
      parts: myRocket.netParts,
    };

    const packet = {
      type: "POST",
      request: "rocket_data",
      rocket_data: rocketData,
    };

    socket.send(JSON.stringify(packet));
  });

  addHook("rocket:draw", ({ rocket, camera }) => {
    if (!isConnected() || rocket.id !== target) {
      return;
    }

    for (const other of otherRockets) {
      const stack = buildStack(other.parts);

      const body = getBody(other.pos.body);

      if (!stack || !body) {
        continue;
      }

      const ghost = {
        id: `remote-${other.user}`,
        pos: { x: body.pos.x + other.pos.x, y: body.pos.y + other.pos.y },
        angle: other.pos.z,
        stack: stack,
      };

      drawRocket(ghost, camera);
    }
  });

  function drawNameButton(user, pos, stack, camera) {
    const dx = (pos.x - camera.pos.x) * scale;
    const dy = (pos.y - camera.pos.y) * scale;
    const x = width / 2 + dx * Math.cos(camera.angle) - dy * Math.sin(camera.angle);
    const y = height / 2 + dx * Math.sin(camera.angle) + dy * Math.cos(camera.angle);
    const tall = stack.h * (scale / c.partUnits);

    GUIAPI.button(
      x - 60,
      y - tall / 2 - 36,
      120,
      28,
      { id: `mp-player-${user}`, ...mStyle },
      user,
    );
  }

  addHook("draw:absolute", ({ camera }) => {
    if (!isConnected() || inVab || inMap || inMainMenu) {
      return;
    }

    const myRocket = rockets.find((rocket) => rocket.id === target);

    if (myRocket && myRocket.stack) {
      drawNameButton(username, myRocket.pos, myRocket.stack, camera);
    }

    for (const other of otherRockets) {
      const stack = buildStack(other.parts);
      const body = getBody(other.pos.body);

      if (!stack || !body) {
        continue;
      }

      const pos = { x: body.pos.x + other.pos.x, y: body.pos.y + other.pos.y };
      drawNameButton(other.user, pos, stack, camera);
    }
  });

  // Draw multiplayer menu
  addHook("draw:absolute", () => {
    if (multiplayerOpen) {
      GUIAPI.panel(400, 300, { id: "mp-panel", dim: true, borderColor: "#555" }, "Multiplayer", (ui) => {
        let status = "Not connected";
        if (isConnected()) {
          status = "Connected";
        } else if (socket?.readyState === WebSocket.CONNECTING) {
          status = "Connecting...";
        }
        ui.label(status, { align: CENTER });
        ui.button(0, 0, undefined, 40, { id: "mp-ip" }, `Set IP: ${connectionIP}`)
        ui.button(0, 0, undefined, 40, { id: "mp-username" }, `Set Username: ${username}`)
        ui.button(0, 0, undefined, 40, { id: "mp-close", ...mStyleDanger }, "Close");
        ui.button(0, 0, undefined, 40, { id: "mp-connect", ...mStyle }, "Connect!");
      });
    }
  })
})();