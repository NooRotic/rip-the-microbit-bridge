# rip-the-microbit-bridge

Control BBC micro:bit V2 hardware over USB serial from Node.js. NeoPixel LEDs, servos, DC motors, and the 5x5 LED matrix — all via a typed TypeScript API.

## Install

```bash
npm install rip-the-microbit-bridge
```

## Flash the Firmware

**Option A: Drag-and-drop**
1. Download `firmware.hex` from the [latest release](https://github.com/NooRotic/rip-the-microbit-bridge/releases)
2. Plug in your micro:bit (it appears as a USB drive)
3. Drag `firmware.hex` onto the MICROBIT drive

**Option B: CLI**
```bash
npx rip-the-microbit-bridge flash
```

## Quick Start

```typescript
import { MicrobitClient, SerialTransport } from 'rip-the-microbit-bridge';

const mb = new MicrobitClient({ transport: new SerialTransport() });
await mb.connect();

await mb.led(0, 255, 70);     // green NeoPixels
await mb.display('HELLO');     // scroll on 5x5 LED matrix
await mb.servo(45);            // tilt servo
console.log(await mb.ping());  // { status: 'pong' }

await mb.disconnect();
```

## API

### MicrobitClient

```typescript
const mb = new MicrobitClient(options?)
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `transport` | `IMicrobitTransport` | — | Transport implementation (required) |
| `commandTimeout` | `number` | `5000` | Command response timeout (ms) |

### Commands

| Method | Description |
|--------|-------------|
| `mb.connect()` | Connect to micro:bit |
| `mb.disconnect()` | Disconnect |
| `mb.ping()` | Ping → `{ status: 'pong' }` |
| `mb.led(r, g, b)` | Set NeoPixel color (0-255 each) |
| `mb.servo(angle)` | Set servo angle (0-180) |
| `mb.motor(speed, duration)` | Run motor (0-100%, ms) |
| `mb.display(text)` | Scroll text on 5x5 LED matrix |
| `mb.activate(opts)` | Full sequence: motor + LED + servo + display |
| `mb.alert(opts)` | Effects: LED flash + display |
| `mb.send(json)` | Raw JSON (escape hatch) |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `ready` | `{ fw, v }` | Firmware booted |
| `arrived` | `{ slot }` | Motor reached target position |
| `heartbeat` | — | 5-second alive check |
| `error` | `Error` | Transport or parse error |
| `disconnect` | — | Connection lost |
| `reconnect` | — | Connection restored |

### Custom Transport

```typescript
import { MicrobitClient, type IMicrobitTransport } from 'rip-the-microbit-bridge';

class MyBleTransport implements IMicrobitTransport { /* ... */ }

const mb = new MicrobitClient({ transport: new MyBleTransport() });
```

## Hardware

- **Board:** BBC micro:bit V2
- **Connection:** USB serial at 115200 baud
- **NeoPixels:** 4x WS2812 on pin P7
- **Servo:** SG90 on pin P14
- **Motors:** Via Keyestudio expansion board

## License

MIT
