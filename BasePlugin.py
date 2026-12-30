from collections.abc import Callable

class BasePlugin:
    def __init__(self, commands: dict[str, Callable[[str], None]]) -> None:
        self.commands = commands
    def register_commad(self, name: str, command: Callable[[str], None]):
        self.commands[name] = command