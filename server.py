import socket  # for udp socket
import json  # for json packets yk
import threading  # literally so we can have server commands
import sys  # for the command line arguments
import os  # checks if a file exists yk
from argon2 import PasswordHasher  # password hasher :)
from argon2.exceptions import VerifyMismatchError  # mismatch error if its wrong yk
from typing import (
    TypedDict,
    Callable,
)  # for le autocomplete for this structures of dictionaries
import tomllib  # to load config.toml
import importlib # To load the plugins dynamically

type address = tuple[str, int]

class Plugin(TypedDict):
    module: str
    class_name: str

class Vec2(TypedDict):
    x: float
    y: float
    z: float


class RocketData(TypedDict):
    user: str
    pos: Vec2
    parts: list

class Message(TypedDict):
    username: str
    message: str

rocket_data: list[RocketData] = []
if os.path.exists("rocket_data.json") and os.path.getsize("rocket_data.json") > 0:
    with open("rocket_data.json", "r", encoding="utf-8") as f:
        rocket_data = json.load(f)

messages: list[Message] = []
if os.path.exists("messages.json") and os.path.getsize("rocket_data.json") > 0:
    with open("messages.json", "r", encoding="utf-8") as f:
        messages = json.load(f)


# this allows you to get the json packet and the address it comes from
def recive_json_packet(sock: socket.socket) -> tuple[dict, address]:
    raw_data, address = sock.recvfrom(65536)  # this gets a little under 64KB of data
    data = json.loads(raw_data.decode("utf-8"))  # makes sure it parses the utf-8 bytes
    # Should return something like
    # ({"type": "conn"}, ("127.0.0.1", 2352))
    return (data, address)


# this allows you to send json data to the address
def send_json_packet(sock: socket.socket, addr: address, data: dict) -> None:
    raw_data = json.dumps(data).encode(
        "utf-8"
    )  # this turns the json into raw utf-8 bytes
    sock.sendto(raw_data, addr)  # this sends the utf-8 bytes to the address


# ==== COMMANDS LOOP ====
def handle_commands(
    stop_event: threading.Event, commands: dict[str, Callable[[str], None]]
) -> None:
    while cmd := input("Enter a command: ").strip():
        if "exit" in cmd:
            stop_event.set()
            with open("rocket_data.json", "w", encoding="utf-8") as f:
                json.dump(rocket_data, f)

            with open("messages.json", "w", encoding="utf-8") as f:
                json.dump(messages, f)

            break

        for key, val in commands.items():
            if key in cmd:
                val(cmd)


# ==== END OF COMMMANDS LOOP ====


def startup(stop_event: threading.Event, hasher: PasswordHasher) -> None:
    if os.path.exists("password.txt") and os.path.getsize("password.txt") > 0:
        with open("password.txt", "r", encoding="utf-8") as f:
            password = f.read()

        try:
            hasher.verify(password, input("Enter the password: "))
            print("Logged in!")
        except VerifyMismatchError:
            print("Password wrong, server shutting down")
            stop_event.set()
    else:
        password = hasher.hash(input("Enter your password: "))
        with open("password.txt", "w", encoding="utf-8") as f:
            f.write(password)

def load_plugins(commands: dict[str, Callable[[str], None]]):
    plugins: list[Plugin] = []
    if os.path.exists("plugins.json"):
        with open("plugins.json", "r", encoding="utf-8") as f:
            plugins = json.load(f)

        for plugin in plugins:
            plugin_module = (
                sys.modules[plugin["module"]]
                if plugin["module"] in sys.modules
                else importlib.import_module(plugin["module"])
            )
            plugin_class = getattr(plugin_module, plugin["class_name"])
            plugin_class(commands)

def main(argc: int, argv: list[str]) -> int:
    args: dict[str, str] = (
        {}
    )  # this is key: value for the arguments if there is arguments

    # ==== ARGUMENT PARSER ====
    if argc < 0:
        arg_pos = 1  # starts at index 1 as index 0 is the filepath
        while arg_pos < argc:  # this prevents Index errors
            if argv[arg_pos].startswith("-"):  # this checks if it starts with -
                # this does arg vec at argument position without the - at the start
                # and sets it to the value one index ahead of it
                args[argv[arg_pos].removeprefix("-")] = argv[arg_pos + 1]
                arg_pos += (
                    2  # goes 2 positions ahead cuz we used the next positon already
                )
            else:
                arg_pos += 1  # this goes one position if it doesnt starts with -
    # ==== END OF ARGUMENT PARSER ====

    # ===== SOCKET STUFF ====
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.bind(("0.0.0.0", 20014))
    sock.settimeout(
        float(args.get("timeout", 5))
    )  # sets the socket timeout to 5 seconds

    stop_event = threading.Event()  # this creates the stop_event
    pwd_hasher = PasswordHasher()  # this creates the password hasher
    startup(stop_event, pwd_hasher)

    commands: dict[str, Callable[[str], None]] = {}
    load_plugins(commands)

    with open("config.toml", "rb", encoding="utf-8") as f:
        config = tomllib.load(f)
    threading.Thread(
        target=handle_commands, args=(stop_event, commands), daemon=True
    ).start()  # starts the command loop on a seperate thread

    connected_ips: list[address] = []

    if stop_event.is_set():
        return -1

    # ==== MAINLOOP ====
    while not stop_event.is_set():
        data, addr = recive_json_packet(
            sock
        )  # LEAVE THIS OUTSIDE OF THE FUCKING TRY EXCEPT
        try:
            if data.get("type") is None:
                send_json_packet(
                    sock,
                    addr,
                    {
                        "type": "error",
                        "message": "You have not sent a type",
                    },  # sends error if they have not sent a type of request
                )
                continue
            # the fix is above this mainloop at sock.settimeout
        except TimeoutError:
            send_json_packet(
                sock, addr, {"type": "warning", "message": "Server has timed out"}
            )
            continue
        except (OSError, KeyError):
            send_json_packet(
                sock,
                addr,
                {"type": "error", "message": "You have sent an invalid json"},
            )
            continue
        match data["type"]:
            case "conn":
                if addr not in connected_ips:
                    connected_ips.append(addr)  # tracks if they are online
                    send_json_packet(sock, addr, {"type": "ACK"})
                else:
                    send_json_packet(
                        sock,
                        addr,
                        {"type": "error", "message": "You are already connected"},
                    )
            case "dis":
                if addr not in connected_ips:
                    send_json_packet(
                        sock,
                        addr,
                        {"type": "error", "message": "You have not connected yet"},
                    )  # sends error if they are not connected
                else:
                    send_json_packet(sock, addr, {"type": "ACK"})
                    connected_ips.remove(addr)
            case "GET":
                match data["request"]:
                    case "rockets_data":
                        send_json_packet(
                            sock, addr, {"type": "ACK", "data": rocket_data}
                        )
                    case "server_info":
                        info = config["info"]
                        send_json_packet(
                            sock,
                            addr,
                            {
                                "type": "ACK",
                                "data": {
                                    "title": info["title"],
                                    "description": info["description"],
                                    "links": info["links"],
                                    "mods": info.get("mods", []),
                                    "discovery": info["discovery"],
                                },
                            },
                        )
                    case "config":
                        send_json_packet(
                            sock,
                            addr,
                            {
                                "authentication": config["authentication"],
                                "max_players": config["max_players"],
                            },
                        )

                    case "messages":
                        send_json_packet(
                            sock,
                            addr,
                            {
                                "type": "ACK",
                                "messages": messages
                            }
                        )
            case "POST":
                match data["request"]:
                    case "rocket_data":
                        try:
                            rocket_info: RocketData = data["rocket_data"]
                            if (
                                isinstance(rocket_info["user"], str)
                                and isinstance(rocket_info["pos"], dict)
                                and isinstance(rocket_info["parts"], list)
                            ):
                                rocket_data.append(
                                    {
                                        "user": rocket_info["user"],
                                        "pos": rocket_info["pos"],
                                        "parts": rocket_info["parts"],
                                    }
                                )
                                send_json_packet(sock, addr, {"type": "ACK"})
                            else:
                                raise TypeError("Wrong types has been sent")
                        except KeyError:
                            send_json_packet(
                                sock,
                                addr,
                                {
                                    "type": "error",
                                    "message": "Invalid Rocket data sent",
                                },
                            )
                        except TypeError as e:
                            send_json_packet(
                                sock, addr, {"type": "error", "message": str(e)}
                            )
                    case "chat_message":
                        messages.append({"username": data["username"], "message": data["message"]})
                        send_json_packet(sock, addr, {"type": "ACK"})

    # ==== END OF MAINLOOP ====
    # ==== END OF SOCKET STUFF ====

    return 0


if __name__ == "__main__":
    sys.exit(main(len(sys.argv), sys.argv))
