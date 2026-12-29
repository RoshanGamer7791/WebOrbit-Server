(() => {
  let multiplayerOpen = false;
  let connectionIP = "https://weborbit.kyos.fun/server"

  let mStyle = {
    baseColor: "#00b4d8"
  }
  
  let mStyleDanger = {
    baseColor: "#ff3b3b"
  }

  // This hooks onto the main menu buttons and adds the multiplayer button
  addHook("menu:buttons", (buttons) => [
    ...buttons,
    { id: "menu-multiplayer", label: "Multiplayer", style: mStyle},
  ]);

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
      o = connectionIP;
      connectionIP = prompt("Enter domain or IP: ")
      if (connectionIP == null) {
        connectionIP = o;
      }
    }
  }); // you should finish the relay at some point

  // Draw multiplayer menu
  addHook("draw:absolute", () => {
    if (multiplayerOpen) {
      GUIAPI.panel(400, 300, { id: "mp-panel", dim: true, borderColor: "#555" }, "Multiplayer", (ui) => {
        ui.label("Not connected", { align: CENTER });
        ui.button(0, 0, undefined, 40, { id: "mp-ip" }, `Set IP: ${connectionIP}`)
        ui.button(0, 0, undefined, 40, { id: "mp-close", ...mStyleDanger }, "Close");
        ui.button(0, 0, undefined, 40, { id: "mp-connect", ...mStyle }, "Connect!");
      });
    }
  })
})();
