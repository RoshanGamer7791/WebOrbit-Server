# Commands

## Errors and Warnings
The server may return
```json
{"type": "error", "message": "message"}
```
It is your job to handle these errors.
and fix them

The server also may return
```json
{"type": "warning", "message": "message"}
```
These can be safely ignored

## Client-Side commands

### Connect
To use this you send
```json
{"type": "conn"}
```
to the server and it should return
```json
{"type": "ACK"}
```

### Disconnect
To use this you send
```json
{"type": "dis"}
```
to the server and it should return
```json
{"type": "ACK"}
```

### Get

This can get your info for the server  
Eg. Rocket Data and server info

#### Rocket Data

To get the rocket data you send
```json
{"type": "GET", "request": "rocket_data"}
```
and it should return something like
```json
{"type": "ACK", "rocket_data": []}
```
The rocket data array is your rocket data  
The rocket data array is full of objects that look like
```json
{
    "user": "username",
    "pos": {"x": 12412, "y": 12512, "z": 45},
    "parts": []
}
```
The username is the person who owns the rocket.  
The pos is the x and y coordinates of the rocket. Z is the direction the rocket is facing. They are floats.  
The parts is an array of parts for the rocket.

#### Server info
To get this you send
```json
{"type": "GET", "request": "server_info"}
```

This should return something like
```json
{
    "type": "ACK",
    "info": {
        "title": "Server Title",
        "description": "Server description",
        "links": ["links the servers discord and stuff"],
        "mods": [
            {
                "mod_type": "part_pack",
                "download_link": "https://github.com"
            }
        ],
        "discoverable": true
    }
}
```

The mod type is either part_pack or js_plugin. The download link is where to do a HTTP GET request to.

discoverable is either true or false

#### Messages

To get this you send
```json
{"type": "GET", "request": "messages"}
```

This should return something like
```json
{
    "type": "ACK",
    "messages": [
        {
            "username": "Test",
            "message": "Example"
        }
    ]
}
```
Messages is an array following that object syntax

## Server-Side commands

### Post

#### Rocket Data

To Post your rocket data to the server you send json following tihs format
```json
{
    "type": "POST",
    "request": "rocket_data",
    "rocket_data": {
        "user": "username",
        "pos": {
            "x": 125214.21512,
            "y": 125124.12512, 
            "z": 24.52
        },
        "parts": []
    }
}
```

and it returns
```json
{"type": "ACK"}
```

#### Message

To post your chat message you send

```json
{"type": "chat_message", "username": "Your username", "message": "Your message"}
```

It should return

```json
{"type": "ACK"}
```