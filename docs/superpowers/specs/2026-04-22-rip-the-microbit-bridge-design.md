# rip-the-microbit-bridge -- Design Spec

**Date:** 2026-04-22
**Status:** Approved
**Repo:** `C:\Dev\projects\stickchat-v2` -> GitHub `NooRotic/rip-the-microbit-bridge`

## Overview

A public npm package providing a TypeScript client + MicroPython firmware for controlling BBC micro:bit V2 hardware (NeoPixel LEDs, servos, DC motors, 5x5 LED matrix) over USB serial. Designed as a standalone, open-source library that anyone can use. RipTheAI Bot v2 consumes it as a dependency via `npm install`, same as any other user.

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Package scope | Transport + standard command protocol (Option B) | Sweet spot: useful out of the box, not Twitch-specific |
| Package name | `rip-the-microbit-bridge` | Brand tie-in, clearly communicates purpose |
| License | MIT | Maximum adoption, Rip's private bot stays private regardless |
| Transport | USB serial now, BLE later via transport interface | USB is rock solid; interface prevents breaking change when BLE ships |
| Repo structure | Monorepo (`packages/client` + `packages/firmware`) | Protocol changes touch both sides in one commit |
| Firmware flash | Hex in GitHub releases + CLI (`npx flash`) | Drag-and-drop for users, CLI for devs |

## Public/Private Boundary

### Public: `rip-the-microbit-bridge` (this repo)

- `packages/client/` -- TypeScript npm package
  - `IMicrobitTransport` interface
  - `SerialTransport` (USB, auto-detect by VID/PID, auto-reconnect)
  - `MicrobitClient` high-level API
  - CLI (`npx rip-the-microbit-bridge flash|test`)
  - Error classes
- `packages/firmware/` -- MicroPython for micro:bit V2
  - `main.py` command handler
  - Pre-built `.hex` in GitHub releases
- `examples/` -- basic, twitch-alerts, express-api
- `docs/` -- protocol reference, hardware setup, custom firmware guide

### Private: `riptheai-bot-v2` (separate repo)

- `MicrobitService` -- thin Awilix wrapper around `MicrobitClient`, extends `EventEmitter`, fires events on Emittery bus
- `StickChatService` -- slot mapping, `!stickchat` chat commands, queue/debounce
- Alert integrations -- `twitch:sub` -> LED rainbow, `twitch:raid` -> victory spin, etc.
- OBS scene switching on `stickchat:activate` / `stickchat:complete`
- `config/stickchat.config.ts` -- slot assignments, colors, stick names

## Transport Interface

```typescript
interface IMicrobitTransport {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  send(data: string): Promise<void>;
  on(event: 'data', cb: (line: string) => void): void;
  on(event: 'error', cb: (err: Error) => void): void;
  on(event: 'disconnect', cb: () => void): void;
  readonly connected: boolean;
}
```

### SerialTransport (v1)

```typescript
class SerialTransport implements IMicrobitTransport {
  constructor(options?: {
    port?: string;            // e.g. 'COM8', '/dev/ttyACM0'
    baudRate?: number;        // default: 115200
    autoDetect?: boolean;     // default: true (finds micro:bit by VID 0x0D28)
    reconnect?: boolean;      // default: true
    reconnectInterval?: number; // default: 3000ms
  })
}
```

Auto-detect scans COM ports for VID `0x0D28` (ARM/mbed), PID `0x0204` (DAPLink CDC). Falls back to error with scanned port list if not found.

## MicrobitClient API

```typescript
class MicrobitClient extends EventEmitter {
  constructor(options?: { transport?: IMicrobitTransport });

  // Lifecycle
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  ping(): Promise<{ status: 'pong' }>;

  // Hardware commands
  led(r: number, g: number, b: number): Promise<void>;
  servo(angle: number): Promise<void>;
  motor(speed: number, duration: number): Promise<void>;
  display(text: string): Promise<void>;

  // Compound commands
  activate(opts: { slot: number; color: [number, number, number]; text: string }): Promise<void>;
  alert(opts: { type: 'sub' | 'raid' | 'cheer' | 'custom'; text: string }): Promise<void>;

  // Raw JSON escape hatch
  send(payload: Record<string, unknown>): Promise<unknown>;

  // Events
  on(event: 'ready', cb: (info: { fw: string; v: string }) => void): this;
  on(event: 'data', cb: (msg: Record<string, unknown>) => void): this;
  on(event: 'arrived', cb: (data: { slot: number }) => void): this;
  on(event: 'heartbeat', cb: () => void): this;
  on(event: 'error', cb: (err: Error) => void): this;
  on(event: 'disconnect', cb: () => void): this;
  on(event: 'reconnect', cb: () => void): this;
}
```

All hardware commands return Promises that resolve when the micro:bit acknowledges the command, or reject after a configurable timeout (default 5s).

## JSON Protocol

### Commands (Node.js -> micro:bit)

```jsonc
// Individual hardware
{"cmd":"ping"}
{"cmd":"led","r":255,"g":100,"b":0}
{"cmd":"servo","angle":45}
{"cmd":"motor","speed":50,"duration":1200}
{"cmd":"display","text":"hello"}

// Compound
{"cmd":"activate","slot":3,"color":[255,100,0],"text":"yo whats good"}
{"cmd":"alert","type":"sub","text":"NEW SUB: @user!"}
```

### Responses (micro:bit -> Node.js)

```jsonc
// Startup
{"status":"ready","fw":"rtmb","v":"1.0.0"}

// Command ack
{"status":"ok","cmd":"led"}
{"status":"pong"}
{"status":"arrived","slot":3}

// Background
{"status":"heartbeat","slot":3,"battery":"usb"}

// Error
{"status":"error","msg":"motor_stall"}
```

One JSON object per line, newline-delimited.

## MicroPython Firmware

~120 lines. Key design choices:

- **No `json` module** -- string matching for parsing (`'"ping"' in raw`). More reliable and uses less RAM on the 128KB device.
- `uart.init(115200)` without pin args takes over USB serial from REPL.
- Heartbeat via counter: `heartbeat_counter += 1` each 50ms loop iteration, send + reset at 100 (5s).
- NeoPixels on P7, servo PWM on P14, motor via Keyestudio expansion board STC8G/HR8833 driver.
- `activate` command runs a sequence: motor rotate -> NeoPixel color -> servo tilt -> display scroll -> send `arrived` response.

## Directory Layout

```
rip-the-microbit-bridge/
├─ packages/
│  ├─ client/                  ← npm package (TypeScript)
│  │  ├─ src/
│  │  │  ├─ index.ts           ← public exports
│  │  │  ├─ MicrobitClient.ts  ← high-level API
│  │  │  ├─ transport/
│  │  │  │  ├─ ITransport.ts   ← interface
│  │  │  │  └─ SerialTransport.ts
│  │  │  ├─ protocol/
│  │  │  │  ├─ commands.ts     ← command types + builders
│  │  │  │  └─ responses.ts    ← response types + parsers
│  │  │  ├─ errors.ts          ← custom error classes
│  │  │  └─ cli.ts             ← npx flash + test commands
│  │  ├─ __tests__/
│  │  ├─ package.json
│  │  └─ tsconfig.json
│  │
│  └─ firmware/                ← MicroPython for micro:bit
│     ├─ main.py               ← command handler
│     ├─ lib/
│     │  └─ keyes_mecanum.py   ← Keyestudio driver (if needed)
│     ├─ build/                ← built hex, gitignored
│     └─ README.md
│
├─ examples/
│  ├─ basic.ts
│  ├─ twitch-alerts.ts
│  └─ express-api.ts
│
├─ docs/
│  ├─ protocol.md
│  ├─ hardware-setup.md
│  └─ custom-firmware.md
│
├─ package.json                ← workspace root (pnpm)
├─ LICENSE                     ← MIT
└─ README.md
```

## Error Handling

### Custom Error Classes

| Error | When | Includes |
|-------|------|----------|
| `MicrobitNotFoundError` | No micro:bit detected on any port | scanned ports, expected VID/PID |
| `PortAccessError` | Port exists but can't be opened | port name, suggestion ("another app using it?") |
| `CommandTimeoutError` | No response within timeout | command sent, timeout duration |
| `FirmwareError` | micro:bit sent `{"status":"error"}` | error message from firmware |

### Error Flow

- **Commands** -> return Promise (resolve on ack, reject on timeout/error)
- **Background events** (heartbeat, disconnect) -> EventEmitter
- **Garbled data** (non-JSON, REPL noise) -> emit `error` event, discard line, continue
- **Connection lost** -> emit `disconnect`, auto-reconnect every 3s, emit `reconnect` on success
- Never throw from events. Never swallow command errors.

## Testing

### Unit Tests (Vitest, runs in CI)

`MockTransport` implements `ITransport` -- records sent commands, emits canned responses, simulates disconnect/error.

Covers: command serialization, response parsing, event emission, auto-reconnect, timeout handling, protocol version mismatch, CLI argument parsing.

### Integration Tests (manual, `@hardware` tag)

Run with `pnpm test:hardware`. Requires physical micro:bit plugged in. Skipped in CI.

Covers: auto-detect COM port, connect + ready signal, ping/pong round-trip, each command type, heartbeat reception, disconnect + reconnect cycle.

## CI/CD (GitHub Actions)

On tag push (`v*`):
1. Run unit tests
2. `uflash` builds `firmware.hex` from `packages/firmware/main.py`
3. Upload `firmware.hex` as GitHub release artifact
4. `npm publish` for `packages/client`

## Bot Integration Pattern (for riptheai-bot-v2)

```typescript
// backend/src/services/microbitService.ts
import { MicrobitClient } from 'rip-the-microbit-bridge';
import { EventEmitter } from 'events';

export class MicrobitService extends EventEmitter {
  private client: MicrobitClient;

  constructor() {
    super();
    this.client = new MicrobitClient();
    this.client.on('arrived', (data) => this.emit('arrived', data));
    this.client.on('disconnect', () => this.emit('disconnect'));
    this.client.on('reconnect', () => this.emit('reconnect'));
  }

  async initialize() { await this.client.connect(); }
  async activate(slot: number, color: [number, number, number], text: string) {
    await this.client.activate({ slot, color, text });
  }
  async alert(type: string, text: string) {
    await this.client.alert({ type: type as any, text });
  }
}

// container.ts -- register in Awilix
microbitService: asClass(MicrobitService).singleton(),

// event-wiring.ts -- bridge to Emittery
microbitService.on('arrived', (data) => {
  eventBus.emit('stickchat:arrived', data).catch(wireLog.debug);
});
```

## Hardware Reference

- **micro:bit V2**: nRF52833, 128KB RAM, BLE 5.1, USB serial (VID 0x0D28, PID 0x0204)
- **Keyestudio Expansion Board**: STC8G co-processor + HR8833 motor driver
- **Pin map**: P7 (NeoPixel), P14 (servo), P15/P16 (ultrasonic), P3/P4/P10 (line tracker)
- **Baud rate**: 115200
- **Protocol**: newline-delimited JSON, one object per line
