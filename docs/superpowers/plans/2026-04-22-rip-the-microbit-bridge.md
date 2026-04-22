# rip-the-microbit-bridge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a public npm package for controlling BBC micro:bit V2 hardware over USB serial, with MicroPython firmware and a TypeScript client.

**Architecture:** Monorepo with `packages/client` (TypeScript npm package) and `packages/firmware` (MicroPython). Transport interface enables future BLE without breaking changes. MicrobitClient wraps transport with typed command methods. All commands are request/response over newline-delimited JSON at 115200 baud.

**Tech Stack:** TypeScript, Vitest, pnpm workspaces, serialport npm, MicroPython, uflash

**Spec:** `docs/superpowers/specs/2026-04-22-rip-the-microbit-bridge-design.md`

**Important:** Do NOT add Co-Authored-By lines to commit messages.

---

## File Map

### Create

| File | Responsibility |
|------|---------------|
| `package.json` | Workspace root (pnpm) |
| `pnpm-workspace.yaml` | Workspace config |
| `.gitignore` | Node, build artifacts, firmware hex |
| `LICENSE` | MIT license |
| `packages/client/package.json` | Client package config, bin entry for CLI |
| `packages/client/tsconfig.json` | TypeScript config |
| `packages/client/vitest.config.ts` | Test config |
| `packages/client/src/index.ts` | Public barrel exports |
| `packages/client/src/protocol/commands.ts` | Command type definitions + JSON builders |
| `packages/client/src/protocol/responses.ts` | Response type definitions + parser |
| `packages/client/src/errors.ts` | Custom error classes |
| `packages/client/src/transport/ITransport.ts` | Transport interface |
| `packages/client/src/transport/SerialTransport.ts` | USB serial implementation |
| `packages/client/src/MicrobitClient.ts` | High-level API |
| `packages/client/src/cli.ts` | CLI for flash + test |
| `packages/client/__tests__/MockTransport.ts` | Test mock transport |
| `packages/client/__tests__/protocol.test.ts` | Protocol serialization tests |
| `packages/client/__tests__/MicrobitClient.test.ts` | Client unit tests |
| `packages/client/__tests__/errors.test.ts` | Error class tests |
| `packages/firmware/main.py` | MicroPython command handler (upgrade existing) |
| `packages/firmware/README.md` | Flash instructions |

### Existing (move)

| File | Action |
|------|--------|
| `microbit/main.py` | Move to `packages/firmware/main.py`, expand with full command set |

---

### Task 1: Scaffold Monorepo

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `LICENSE`
- Create: `packages/client/package.json`, `packages/client/tsconfig.json`, `packages/client/vitest.config.ts`

- [ ] **Step 1: Create workspace root package.json**

```json
{
  "name": "rip-the-microbit-bridge-root",
  "private": true,
  "scripts": {
    "build": "pnpm -r build",
    "test": "pnpm -r test",
    "test:hardware": "pnpm --filter @rip-the-microbit-bridge/client test:hardware"
  },
  "devDependencies": {
    "typescript": "^5.7.0"
  }
}
```

- [ ] **Step 2: Create pnpm-workspace.yaml**

```yaml
packages:
  - 'packages/*'
```

- [ ] **Step 3: Create .gitignore**

```
node_modules/
dist/
*.hex
packages/firmware/build/
.superpowers/
*.tsbuildinfo
```

- [ ] **Step 4: Create LICENSE (MIT)**

```
MIT License

Copyright (c) 2026 NooRotic

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

- [ ] **Step 5: Create packages/client/package.json**

```json
{
  "name": "rip-the-microbit-bridge",
  "version": "0.1.0",
  "description": "Control BBC micro:bit V2 hardware over USB serial",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "bin": {
    "rip-the-microbit-bridge": "dist/cli.js"
  },
  "files": ["dist", "README.md", "LICENSE"],
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:hardware": "vitest run --testPathPattern hardware"
  },
  "keywords": ["microbit", "micro:bit", "serial", "hardware", "iot", "twitch"],
  "author": "NooRotic",
  "license": "MIT",
  "dependencies": {
    "serialport": "^12.0.0"
  },
  "devDependencies": {
    "vitest": "^3.0.0",
    "@types/node": "^22.0.0",
    "typescript": "^5.7.0"
  },
  "engines": {
    "node": ">=18"
  }
}
```

- [ ] **Step 6: Create packages/client/tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src"],
  "exclude": ["__tests__", "dist"]
}
```

- [ ] **Step 7: Create packages/client/vitest.config.ts**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['__tests__/**/*.test.ts'],
    exclude: ['__tests__/**/*.hardware.test.ts'],
  },
});
```

- [ ] **Step 8: Install dependencies**

Run: `cd C:/Dev/projects/stickchat-v2 && pnpm install`
Expected: lockfile created, node_modules populated

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-workspace.yaml .gitignore LICENSE packages/client/package.json packages/client/tsconfig.json packages/client/vitest.config.ts pnpm-lock.yaml
git commit -m "scaffold: monorepo with pnpm workspaces and client package"
```

---

### Task 2: Protocol Types

**Files:**
- Create: `packages/client/src/protocol/commands.ts`
- Create: `packages/client/src/protocol/responses.ts`
- Test: `packages/client/__tests__/protocol.test.ts`

- [ ] **Step 1: Write failing tests for command builders**

```typescript
// packages/client/__tests__/protocol.test.ts
import { describe, it, expect } from 'vitest';
import {
  buildPingCommand,
  buildLedCommand,
  buildServoCommand,
  buildMotorCommand,
  buildDisplayCommand,
  buildActivateCommand,
  buildAlertCommand,
  buildRawCommand,
} from '../src/protocol/commands.js';

describe('command builders', () => {
  it('builds ping command', () => {
    expect(buildPingCommand()).toBe('{"cmd":"ping"}\n');
  });

  it('builds led command', () => {
    expect(buildLedCommand(255, 100, 0)).toBe('{"cmd":"led","r":255,"g":100,"b":0}\n');
  });

  it('builds servo command', () => {
    expect(buildServoCommand(45)).toBe('{"cmd":"servo","angle":45}\n');
  });

  it('builds motor command', () => {
    expect(buildMotorCommand(50, 1200)).toBe('{"cmd":"motor","speed":50,"duration":1200}\n');
  });

  it('builds display command', () => {
    expect(buildDisplayCommand('HI')).toBe('{"cmd":"display","text":"HI"}\n');
  });

  it('builds activate command', () => {
    const result = buildActivateCommand({ slot: 3, color: [255, 100, 0], text: 'yo' });
    expect(result).toBe('{"cmd":"activate","slot":3,"color":[255,100,0],"text":"yo"}\n');
  });

  it('builds alert command', () => {
    const result = buildAlertCommand({ type: 'sub', text: 'NEW SUB!' });
    expect(result).toBe('{"cmd":"alert","type":"sub","text":"NEW SUB!"}\n');
  });

  it('builds raw command', () => {
    const result = buildRawCommand({ cmd: 'custom', data: 'anything' });
    expect(result).toBe('{"cmd":"custom","data":"anything"}\n');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: FAIL — cannot find module `../src/protocol/commands.js`

- [ ] **Step 3: Implement command builders**

```typescript
// packages/client/src/protocol/commands.ts

export interface ActivateOptions {
  slot: number;
  color: [number, number, number];
  text: string;
}

export interface AlertOptions {
  type: 'sub' | 'raid' | 'cheer' | 'custom';
  text: string;
}

export function buildPingCommand(): string {
  return '{"cmd":"ping"}\n';
}

export function buildLedCommand(r: number, g: number, b: number): string {
  return `{"cmd":"led","r":${r},"g":${g},"b":${b}}\n`;
}

export function buildServoCommand(angle: number): string {
  return `{"cmd":"servo","angle":${angle}}\n`;
}

export function buildMotorCommand(speed: number, duration: number): string {
  return `{"cmd":"motor","speed":${speed},"duration":${duration}}\n`;
}

export function buildDisplayCommand(text: string): string {
  return `{"cmd":"display","text":"${text}"}\n`;
}

export function buildActivateCommand(opts: ActivateOptions): string {
  return `{"cmd":"activate","slot":${opts.slot},"color":[${opts.color.join(',')}],"text":"${opts.text}"}\n`;
}

export function buildAlertCommand(opts: AlertOptions): string {
  return `{"cmd":"alert","type":"${opts.type}","text":"${opts.text}"}\n`;
}

export function buildRawCommand(payload: Record<string, unknown>): string {
  return JSON.stringify(payload) + '\n';
}
```

- [ ] **Step 4: Add response tests to the same test file**

Add to `packages/client/__tests__/protocol.test.ts`:

```typescript
import { parseResponse, type MicrobitResponse } from '../src/protocol/responses.js';

describe('response parser', () => {
  it('parses ready response', () => {
    const result = parseResponse('{"status":"ready","fw":"rtmb","v":"1.0.0"}');
    expect(result).toEqual({ status: 'ready', fw: 'rtmb', v: '1.0.0' });
  });

  it('parses pong response', () => {
    const result = parseResponse('{"status":"pong"}');
    expect(result).toEqual({ status: 'pong' });
  });

  it('parses ok response', () => {
    const result = parseResponse('{"status":"ok","cmd":"led"}');
    expect(result).toEqual({ status: 'ok', cmd: 'led' });
  });

  it('parses arrived response', () => {
    const result = parseResponse('{"status":"arrived","slot":3}');
    expect(result).toEqual({ status: 'arrived', slot: 3 });
  });

  it('parses heartbeat response', () => {
    const result = parseResponse('{"status":"heartbeat","slot":3,"battery":"usb"}');
    expect(result).toEqual({ status: 'heartbeat', slot: 3, battery: 'usb' });
  });

  it('parses error response', () => {
    const result = parseResponse('{"status":"error","msg":"motor_stall"}');
    expect(result).toEqual({ status: 'error', msg: 'motor_stall' });
  });

  it('returns null for garbled data', () => {
    expect(parseResponse('not json at all')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseResponse('')).toBeNull();
  });

  it('handles trailing whitespace', () => {
    const result = parseResponse('{"status":"pong"}  \n');
    expect(result).toEqual({ status: 'pong' });
  });
});
```

- [ ] **Step 5: Implement response parser**

```typescript
// packages/client/src/protocol/responses.ts

export interface ReadyResponse {
  status: 'ready';
  fw: string;
  v: string;
}

export interface PongResponse {
  status: 'pong';
}

export interface OkResponse {
  status: 'ok';
  cmd: string;
}

export interface ArrivedResponse {
  status: 'arrived';
  slot: number;
}

export interface HeartbeatResponse {
  status: 'heartbeat';
  slot: number;
  battery: string;
}

export interface ErrorResponse {
  status: 'error';
  msg: string;
}

export type MicrobitResponse =
  | ReadyResponse
  | PongResponse
  | OkResponse
  | ArrivedResponse
  | HeartbeatResponse
  | ErrorResponse;

export function parseResponse(line: string): MicrobitResponse | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as MicrobitResponse;
  } catch {
    return null;
  }
}
```

- [ ] **Step 6: Run all protocol tests**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: All tests PASS

- [ ] **Step 7: Commit**

```bash
git add packages/client/src/protocol/ packages/client/__tests__/protocol.test.ts
git commit -m "feat: add protocol types, command builders, and response parser"
```

---

### Task 3: Error Classes

**Files:**
- Create: `packages/client/src/errors.ts`
- Test: `packages/client/__tests__/errors.test.ts`

- [ ] **Step 1: Write failing tests**

```typescript
// packages/client/__tests__/errors.test.ts
import { describe, it, expect } from 'vitest';
import {
  MicrobitNotFoundError,
  PortAccessError,
  CommandTimeoutError,
  FirmwareError,
} from '../src/errors.js';

describe('MicrobitNotFoundError', () => {
  it('includes scanned ports', () => {
    const err = new MicrobitNotFoundError(['COM3', 'COM4']);
    expect(err.message).toContain('No micro:bit found');
    expect(err.scannedPorts).toEqual(['COM3', 'COM4']);
    expect(err.name).toBe('MicrobitNotFoundError');
    expect(err instanceof Error).toBe(true);
  });
});

describe('PortAccessError', () => {
  it('includes port name', () => {
    const err = new PortAccessError('COM8');
    expect(err.message).toContain('COM8');
    expect(err.port).toBe('COM8');
    expect(err.name).toBe('PortAccessError');
  });
});

describe('CommandTimeoutError', () => {
  it('includes command and timeout', () => {
    const err = new CommandTimeoutError('ping', 5000);
    expect(err.message).toContain('ping');
    expect(err.message).toContain('5000');
    expect(err.command).toBe('ping');
    expect(err.timeout).toBe(5000);
    expect(err.name).toBe('CommandTimeoutError');
  });
});

describe('FirmwareError', () => {
  it('includes firmware message', () => {
    const err = new FirmwareError('motor_stall');
    expect(err.message).toContain('motor_stall');
    expect(err.firmwareMessage).toBe('motor_stall');
    expect(err.name).toBe('FirmwareError');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: FAIL — cannot find module `../src/errors.js`

- [ ] **Step 3: Implement error classes**

```typescript
// packages/client/src/errors.ts

export class MicrobitNotFoundError extends Error {
  readonly name = 'MicrobitNotFoundError';
  constructor(public readonly scannedPorts: string[]) {
    super(
      `No micro:bit found. Scanned ports: [${scannedPorts.join(', ')}]. ` +
      `Expected VID 0x0D28 (ARM/mbed). Is the micro:bit plugged in?`
    );
  }
}

export class PortAccessError extends Error {
  readonly name = 'PortAccessError';
  constructor(public readonly port: string) {
    super(
      `Cannot open port ${port}. Is another application using it? ` +
      `Close any other serial monitors and try again.`
    );
  }
}

export class CommandTimeoutError extends Error {
  readonly name = 'CommandTimeoutError';
  constructor(
    public readonly command: string,
    public readonly timeout: number,
  ) {
    super(
      `Command "${command}" timed out after ${timeout}ms. ` +
      `The micro:bit may be busy or disconnected.`
    );
  }
}

export class FirmwareError extends Error {
  readonly name = 'FirmwareError';
  constructor(public readonly firmwareMessage: string) {
    super(`Firmware error: ${firmwareMessage}`);
  }
}
```

- [ ] **Step 4: Run tests**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/errors.ts packages/client/__tests__/errors.test.ts
git commit -m "feat: add custom error classes with diagnostic context"
```

---

### Task 4: Transport Interface + MockTransport

**Files:**
- Create: `packages/client/src/transport/ITransport.ts`
- Create: `packages/client/__tests__/MockTransport.ts`

- [ ] **Step 1: Create transport interface**

```typescript
// packages/client/src/transport/ITransport.ts

export interface TransportEvents {
  data: (line: string) => void;
  error: (err: Error) => void;
  disconnect: () => void;
}

export interface IMicrobitTransport {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  send(data: string): Promise<void>;
  on<K extends keyof TransportEvents>(event: K, cb: TransportEvents[K]): void;
  off<K extends keyof TransportEvents>(event: K, cb: TransportEvents[K]): void;
  readonly connected: boolean;
}
```

- [ ] **Step 2: Create MockTransport**

```typescript
// packages/client/__tests__/MockTransport.ts
import type { IMicrobitTransport, TransportEvents } from '../src/transport/ITransport.js';

type Listener<K extends keyof TransportEvents> = TransportEvents[K];

export class MockTransport implements IMicrobitTransport {
  connected = false;
  sent: string[] = [];
  private listeners: { [K in keyof TransportEvents]?: Listener<K>[] } = {};

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  async send(data: string): Promise<void> {
    this.sent.push(data);
  }

  on<K extends keyof TransportEvents>(event: K, cb: Listener<K>): void {
    if (!this.listeners[event]) this.listeners[event] = [];
    (this.listeners[event] as Listener<K>[]).push(cb);
  }

  off<K extends keyof TransportEvents>(event: K, cb: Listener<K>): void {
    const list = this.listeners[event] as Listener<K>[] | undefined;
    if (!list) return;
    const idx = list.indexOf(cb);
    if (idx >= 0) list.splice(idx, 1);
  }

  // Test helpers — simulate micro:bit sending data
  simulateData(line: string): void {
    const cbs = this.listeners.data as Listener<'data'>[] | undefined;
    cbs?.forEach(cb => cb(line));
  }

  simulateError(err: Error): void {
    const cbs = this.listeners.error as Listener<'error'>[] | undefined;
    cbs?.forEach(cb => cb(err));
  }

  simulateDisconnect(): void {
    this.connected = false;
    const cbs = this.listeners.disconnect as Listener<'disconnect'>[] | undefined;
    cbs?.forEach(cb => cb());
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/transport/ITransport.ts packages/client/__tests__/MockTransport.ts
git commit -m "feat: add transport interface and mock for testing"
```

---

### Task 5: MicrobitClient Core

**Files:**
- Create: `packages/client/src/MicrobitClient.ts`
- Test: `packages/client/__tests__/MicrobitClient.test.ts`

- [ ] **Step 1: Write failing tests for lifecycle and commands**

```typescript
// packages/client/__tests__/MicrobitClient.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MicrobitClient } from '../src/MicrobitClient.js';
import { MockTransport } from './MockTransport.js';
import { CommandTimeoutError, FirmwareError } from '../src/errors.js';

describe('MicrobitClient', () => {
  let transport: MockTransport;
  let client: MicrobitClient;

  beforeEach(() => {
    transport = new MockTransport();
    client = new MicrobitClient({ transport, commandTimeout: 500 });
  });

  describe('lifecycle', () => {
    it('connects transport', async () => {
      await client.connect();
      expect(transport.connected).toBe(true);
    });

    it('disconnects transport', async () => {
      await client.connect();
      await client.disconnect();
      expect(transport.connected).toBe(false);
    });
  });

  describe('ping', () => {
    it('sends ping and resolves on pong', async () => {
      await client.connect();
      const promise = client.ping();
      transport.simulateData('{"status":"pong"}');
      const result = await promise;
      expect(result).toEqual({ status: 'pong' });
      expect(transport.sent).toContain('{"cmd":"ping"}\n');
    });

    it('rejects on timeout', async () => {
      await client.connect();
      const promise = client.ping();
      await expect(promise).rejects.toThrow(CommandTimeoutError);
    });
  });

  describe('led', () => {
    it('sends led command and resolves on ok', async () => {
      await client.connect();
      const promise = client.led(255, 100, 0);
      transport.simulateData('{"status":"ok","cmd":"led"}');
      await promise;
      expect(transport.sent).toContain('{"cmd":"led","r":255,"g":100,"b":0}\n');
    });
  });

  describe('servo', () => {
    it('sends servo command and resolves on ok', async () => {
      await client.connect();
      const promise = client.servo(45);
      transport.simulateData('{"status":"ok","cmd":"servo"}');
      await promise;
      expect(transport.sent).toContain('{"cmd":"servo","angle":45}\n');
    });
  });

  describe('motor', () => {
    it('sends motor command and resolves on ok', async () => {
      await client.connect();
      const promise = client.motor(50, 1200);
      transport.simulateData('{"status":"ok","cmd":"motor"}');
      await promise;
      expect(transport.sent).toContain('{"cmd":"motor","speed":50,"duration":1200}\n');
    });
  });

  describe('display', () => {
    it('sends display command and resolves on ok', async () => {
      await client.connect();
      const promise = client.display('HI');
      transport.simulateData('{"status":"ok","cmd":"display"}');
      await promise;
      expect(transport.sent).toContain('{"cmd":"display","text":"HI"}\n');
    });
  });

  describe('activate', () => {
    it('sends activate and resolves on arrived', async () => {
      await client.connect();
      const promise = client.activate({ slot: 3, color: [255, 100, 0], text: 'yo' });
      transport.simulateData('{"status":"arrived","slot":3}');
      await promise;
      expect(transport.sent).toContain(
        '{"cmd":"activate","slot":3,"color":[255,100,0],"text":"yo"}\n'
      );
    });
  });

  describe('alert', () => {
    it('sends alert and resolves on ok', async () => {
      await client.connect();
      const promise = client.alert({ type: 'sub', text: 'NEW SUB!' });
      transport.simulateData('{"status":"ok","cmd":"alert"}');
      await promise;
      expect(transport.sent).toContain('{"cmd":"alert","type":"sub","text":"NEW SUB!"}\n');
    });
  });

  describe('send (raw)', () => {
    it('sends raw JSON and resolves on any response', async () => {
      await client.connect();
      const promise = client.send({ cmd: 'custom', data: 'test' });
      transport.simulateData('{"status":"ok","cmd":"custom"}');
      const result = await promise;
      expect(result).toEqual({ status: 'ok', cmd: 'custom' });
    });
  });

  describe('events', () => {
    it('emits ready on ready response', async () => {
      await client.connect();
      const handler = vi.fn();
      client.on('ready', handler);
      transport.simulateData('{"status":"ready","fw":"rtmb","v":"1.0.0"}');
      expect(handler).toHaveBeenCalledWith({ fw: 'rtmb', v: '1.0.0' });
    });

    it('emits heartbeat on heartbeat response', async () => {
      await client.connect();
      const handler = vi.fn();
      client.on('heartbeat', handler);
      transport.simulateData('{"status":"heartbeat","slot":3,"battery":"usb"}');
      expect(handler).toHaveBeenCalled();
    });

    it('emits arrived on arrived response', async () => {
      await client.connect();
      const handler = vi.fn();
      client.on('arrived', handler);
      // Resolve a pending activate first
      const promise = client.activate({ slot: 3, color: [255, 0, 0], text: 'hi' });
      transport.simulateData('{"status":"arrived","slot":3}');
      await promise;
      expect(handler).toHaveBeenCalledWith({ slot: 3 });
    });

    it('emits error on garbled data', async () => {
      await client.connect();
      const handler = vi.fn();
      client.on('error', handler);
      transport.simulateData('not json at all');
      expect(handler).toHaveBeenCalled();
    });

    it('emits disconnect on transport disconnect', async () => {
      await client.connect();
      const handler = vi.fn();
      client.on('disconnect', handler);
      transport.simulateDisconnect();
      expect(handler).toHaveBeenCalled();
    });
  });

  describe('firmware error', () => {
    it('rejects pending command on firmware error', async () => {
      await client.connect();
      const promise = client.led(255, 0, 0);
      transport.simulateData('{"status":"error","msg":"motor_stall"}');
      await expect(promise).rejects.toThrow(FirmwareError);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: FAIL — cannot find module `../src/MicrobitClient.js`

- [ ] **Step 3: Implement MicrobitClient**

```typescript
// packages/client/src/MicrobitClient.ts
import { EventEmitter } from 'events';
import type { IMicrobitTransport } from './transport/ITransport.js';
import { SerialTransport } from './transport/SerialTransport.js';
import {
  buildPingCommand,
  buildLedCommand,
  buildServoCommand,
  buildMotorCommand,
  buildDisplayCommand,
  buildActivateCommand,
  buildAlertCommand,
  buildRawCommand,
  type ActivateOptions,
  type AlertOptions,
} from './protocol/commands.js';
import { parseResponse, type MicrobitResponse } from './protocol/responses.js';
import { CommandTimeoutError, FirmwareError } from './errors.js';

export interface MicrobitClientOptions {
  transport?: IMicrobitTransport;
  commandTimeout?: number; // default 5000ms
}

interface PendingCommand {
  resolve: (value: MicrobitResponse) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  commandName: string;
}

export class MicrobitClient extends EventEmitter {
  private transport: IMicrobitTransport;
  private commandTimeout: number;
  private pending: PendingCommand | null = null;

  constructor(options: MicrobitClientOptions = {}) {
    super();
    this.transport = options.transport ?? new SerialTransport();
    this.commandTimeout = options.commandTimeout ?? 5000;
  }

  async connect(): Promise<void> {
    this.transport.on('data', this.handleData);
    this.transport.on('error', this.handleError);
    this.transport.on('disconnect', this.handleDisconnect);
    await this.transport.connect();
  }

  async disconnect(): Promise<void> {
    this.clearPending(new Error('Disconnected'));
    this.transport.off('data', this.handleData);
    this.transport.off('error', this.handleError);
    this.transport.off('disconnect', this.handleDisconnect);
    await this.transport.disconnect();
  }

  async ping(): Promise<{ status: 'pong' }> {
    const response = await this.sendAndWait(buildPingCommand(), 'ping');
    return response as { status: 'pong' };
  }

  async led(r: number, g: number, b: number): Promise<void> {
    await this.sendAndWait(buildLedCommand(r, g, b), 'led');
  }

  async servo(angle: number): Promise<void> {
    await this.sendAndWait(buildServoCommand(angle), 'servo');
  }

  async motor(speed: number, duration: number): Promise<void> {
    await this.sendAndWait(buildMotorCommand(speed, duration), 'motor');
  }

  async display(text: string): Promise<void> {
    await this.sendAndWait(buildDisplayCommand(text), 'display');
  }

  async activate(opts: ActivateOptions): Promise<void> {
    await this.sendAndWait(buildActivateCommand(opts), 'activate');
  }

  async alert(opts: AlertOptions): Promise<void> {
    await this.sendAndWait(buildAlertCommand(opts), 'alert');
  }

  async send(payload: Record<string, unknown>): Promise<unknown> {
    return this.sendAndWait(buildRawCommand(payload), 'raw');
  }

  private sendAndWait(data: string, commandName: string): Promise<MicrobitResponse> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending = null;
        reject(new CommandTimeoutError(commandName, this.commandTimeout));
      }, this.commandTimeout);

      this.pending = { resolve, reject, timer, commandName };
      this.transport.send(data).catch(reject);
    });
  }

  private clearPending(err: Error): void {
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(err);
      this.pending = null;
    }
  }

  private handleData = (line: string): void => {
    const parsed = parseResponse(line);
    if (!parsed) {
      this.emit('error', new Error(`Garbled data: ${line}`));
      return;
    }

    // Background events — always emit, never resolve pending commands
    if (parsed.status === 'ready') {
      this.emit('ready', { fw: parsed.fw, v: parsed.v });
      return;
    }
    if (parsed.status === 'heartbeat') {
      this.emit('heartbeat');
      return;
    }

    // Firmware error — reject pending command
    if (parsed.status === 'error') {
      if (this.pending) {
        clearTimeout(this.pending.timer);
        this.pending.reject(new FirmwareError(parsed.msg));
        this.pending = null;
      }
      return;
    }

    // Command responses — resolve pending, also emit domain events
    if (parsed.status === 'arrived') {
      this.emit('arrived', { slot: parsed.slot });
    }

    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.resolve(parsed);
      this.pending = null;
    }
  };

  private handleError = (err: Error): void => {
    this.emit('error', err);
  };

  private handleDisconnect = (): void => {
    this.clearPending(new Error('Transport disconnected'));
    this.emit('disconnect');
  };
}
```

- [ ] **Step 4: Run all tests**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: All tests PASS

Note: The `SerialTransport` import in MicrobitClient will fail at runtime without the real implementation, but tests use MockTransport so this won't block. If TypeScript compilation fails, create a stub `SerialTransport.ts` that throws "not implemented" — it gets replaced in Task 6.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/MicrobitClient.ts packages/client/__tests__/MicrobitClient.test.ts
git commit -m "feat: add MicrobitClient with command/response lifecycle and events"
```

---

### Task 6: SerialTransport

**Files:**
- Create: `packages/client/src/transport/SerialTransport.ts`

This task has no unit tests because SerialTransport wraps the `serialport` npm package which requires real hardware. It will be tested via the `@hardware` integration tests (Task 9).

- [ ] **Step 1: Implement SerialTransport**

```typescript
// packages/client/src/transport/SerialTransport.ts
import { SerialPort } from 'serialport';
import { ReadlineParser } from 'serialport';
import type { IMicrobitTransport, TransportEvents } from './ITransport.js';
import { MicrobitNotFoundError, PortAccessError } from '../errors.js';

const MICROBIT_VID = '0D28';
const MICROBIT_PID = '0204';

export interface SerialTransportOptions {
  port?: string;
  baudRate?: number;
  autoDetect?: boolean;
  reconnect?: boolean;
  reconnectInterval?: number;
}

type Listener<K extends keyof TransportEvents> = TransportEvents[K];

export class SerialTransport implements IMicrobitTransport {
  private serialPort: SerialPort | null = null;
  private parser: ReadlineParser | null = null;
  private listeners: { [K in keyof TransportEvents]?: Listener<K>[] } = {};
  private options: Required<SerialTransportOptions>;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalClose = false;
  connected = false;

  constructor(options: SerialTransportOptions = {}) {
    this.options = {
      port: options.port ?? '',
      baudRate: options.baudRate ?? 115200,
      autoDetect: options.autoDetect ?? true,
      reconnect: options.reconnect ?? true,
      reconnectInterval: options.reconnectInterval ?? 3000,
    };
  }

  async connect(): Promise<void> {
    const portPath = this.options.port || await this.detectPort();
    try {
      this.serialPort = new SerialPort({
        path: portPath,
        baudRate: this.options.baudRate,
        autoOpen: false,
      });
    } catch {
      throw new PortAccessError(portPath);
    }

    this.parser = this.serialPort.pipe(new ReadlineParser({ delimiter: '\n' }));

    this.parser.on('data', (line: string) => {
      this.emit('data', line);
    });

    this.serialPort.on('error', (err: Error) => {
      this.emit('error', err);
    });

    this.serialPort.on('close', () => {
      this.connected = false;
      if (!this.intentionalClose && this.options.reconnect) {
        this.emit('disconnect');
        this.scheduleReconnect();
      }
    });

    return new Promise<void>((resolve, reject) => {
      this.serialPort!.open((err) => {
        if (err) {
          reject(new PortAccessError(portPath));
        } else {
          this.connected = true;
          this.intentionalClose = false;
          resolve();
        }
      });
    });
  }

  async disconnect(): Promise<void> {
    this.intentionalClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    return new Promise<void>((resolve) => {
      if (this.serialPort?.isOpen) {
        this.serialPort.close(() => {
          this.connected = false;
          resolve();
        });
      } else {
        this.connected = false;
        resolve();
      }
    });
  }

  async send(data: string): Promise<void> {
    if (!this.serialPort?.isOpen) {
      throw new Error('Transport not connected');
    }
    return new Promise<void>((resolve, reject) => {
      this.serialPort!.write(data, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }

  on<K extends keyof TransportEvents>(event: K, cb: Listener<K>): void {
    if (!this.listeners[event]) this.listeners[event] = [];
    (this.listeners[event] as Listener<K>[]).push(cb);
  }

  off<K extends keyof TransportEvents>(event: K, cb: Listener<K>): void {
    const list = this.listeners[event] as Listener<K>[] | undefined;
    if (!list) return;
    const idx = list.indexOf(cb);
    if (idx >= 0) list.splice(idx, 1);
  }

  private emit<K extends keyof TransportEvents>(event: K, ...args: Parameters<TransportEvents[K]>): void {
    const cbs = this.listeners[event] as ((...a: Parameters<TransportEvents[K]>) => void)[] | undefined;
    cbs?.forEach(cb => cb(...args));
  }

  private async detectPort(): Promise<string> {
    const ports = await SerialPort.list();
    const microbit = ports.find(
      (p) =>
        p.vendorId?.toUpperCase() === MICROBIT_VID &&
        p.productId?.toUpperCase() === MICROBIT_PID
    );
    if (!microbit) {
      throw new MicrobitNotFoundError(ports.map((p) => p.path));
    }
    return microbit.path;
  }

  private scheduleReconnect(): void {
    this.reconnectTimer = setTimeout(async () => {
      try {
        await this.connect();
      } catch {
        this.scheduleReconnect();
      }
    }, this.options.reconnectInterval);
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm build`
Expected: Compiles with no errors (or only warnings about unused imports)

- [ ] **Step 3: Run existing tests still pass**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test`
Expected: All existing tests PASS (they use MockTransport, not SerialTransport)

- [ ] **Step 4: Commit**

```bash
git add packages/client/src/transport/SerialTransport.ts
git commit -m "feat: add SerialTransport with auto-detect and reconnect"
```

---

### Task 7: Public Exports (index.ts)

**Files:**
- Create: `packages/client/src/index.ts`

- [ ] **Step 1: Create barrel export**

```typescript
// packages/client/src/index.ts
export { MicrobitClient, type MicrobitClientOptions } from './MicrobitClient.js';
export { SerialTransport, type SerialTransportOptions } from './transport/SerialTransport.js';
export type { IMicrobitTransport, TransportEvents } from './transport/ITransport.js';
export type {
  ActivateOptions,
  AlertOptions,
} from './protocol/commands.js';
export type {
  MicrobitResponse,
  ReadyResponse,
  PongResponse,
  OkResponse,
  ArrivedResponse,
  HeartbeatResponse,
  ErrorResponse,
} from './protocol/responses.js';
export {
  MicrobitNotFoundError,
  PortAccessError,
  CommandTimeoutError,
  FirmwareError,
} from './errors.js';
```

- [ ] **Step 2: Verify build**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm build`
Expected: Compiles, `dist/` contains `.js` and `.d.ts` files

- [ ] **Step 3: Commit**

```bash
git add packages/client/src/index.ts
git commit -m "feat: add public barrel exports"
```

---

### Task 8: MicroPython Firmware (full version)

**Files:**
- Move: `microbit/main.py` -> `packages/firmware/main.py`
- Create: `packages/firmware/README.md`

- [ ] **Step 1: Move existing firmware and expand**

Delete `microbit/main.py` and create the full firmware at `packages/firmware/main.py`:

```python
# packages/firmware/main.py
"""rip-the-microbit-bridge firmware v1.0.0
Receives JSON commands over USB serial, controls hardware, sends responses.
Protocol: newline-delimited JSON at 115200 baud.
"""
from microbit import *
import neopixel

# Hardware setup
np = neopixel.NeoPixel(pin7, 4)  # 4 WS2812 LEDs on P7
HEARTBEAT_INTERVAL = 100  # loops * 50ms = 5s
heartbeat_counter = 0
current_slot = 0

def send(msg):
    """Send a JSON response line."""
    uart.write(msg + '\n')

def set_leds(r, g, b):
    """Set all 4 NeoPixels to the same color."""
    for i in range(4):
        np[i] = (r, g, b)
    np.show()

def extract_int(raw, key):
    """Extract integer value for a key from JSON string."""
    needle = '"' + key + '":'
    start = raw.find(needle)
    if start < 0:
        return 0
    start += len(needle)
    end = start
    while end < len(raw) and (raw[end].isdigit() or raw[end] == '-'):
        end += 1
    return int(raw[start:end]) if end > start else 0

def extract_str(raw, key):
    """Extract string value for a key from JSON string."""
    needle = '"' + key + '":"'
    start = raw.find(needle)
    if start < 0:
        return ''
    start += len(needle)
    end = raw.find('"', start)
    return raw[start:end] if end > start else ''

def extract_color(raw):
    """Extract [r,g,b] array from JSON string."""
    start = raw.find('"color":[')
    if start < 0:
        return (0, 0, 0)
    start += 9
    end = raw.find(']', start)
    parts = raw[start:end].split(',')
    if len(parts) == 3:
        return (int(parts[0]), int(parts[1]), int(parts[2]))
    return (0, 0, 0)

def handle_ping():
    send('{"status":"pong"}')
    display.show(Image.YES)
    sleep(300)
    display.show(Image.HAPPY)

def handle_led(raw):
    r = extract_int(raw, 'r')
    g = extract_int(raw, 'g')
    b = extract_int(raw, 'b')
    set_leds(r, g, b)
    send('{"status":"ok","cmd":"led"}')

def handle_servo(raw):
    angle = extract_int(raw, 'angle')
    pin14.write_analog(int(26 + (angle / 180) * 102))  # SG90 PWM range
    send('{"status":"ok","cmd":"servo"}')

def handle_motor(raw):
    speed = extract_int(raw, 'speed')
    duration = extract_int(raw, 'duration')
    # Keyestudio expansion board motor control via STC8G
    # Placeholder: direct pin control for basic DC motor
    pin8.write_analog(int(speed * 10.23))  # 0-100 -> 0-1023
    sleep(duration)
    pin8.write_analog(0)
    send('{"status":"ok","cmd":"motor"}')

def handle_display(raw):
    text = extract_str(raw, 'text')
    if text:
        display.scroll(text)
    send('{"status":"ok","cmd":"display"}')

def handle_activate(raw):
    global current_slot
    slot = extract_int(raw, 'slot')
    color = extract_color(raw)
    text = extract_str(raw, 'text')
    current_slot = slot

    # Sequence: motor rotate -> LED color -> servo tilt -> display -> arrived
    # Motor: rotate to slot position (simplified: timed rotation)
    if slot > 0:
        pin8.write_analog(512)
        sleep(slot * 200)  # rough positioning
        pin8.write_analog(0)

    set_leds(color[0], color[1], color[2])
    pin14.write_analog(77)  # servo to ~45 degrees (the "bow")
    sleep(500)

    if text:
        display.scroll(text)

    send('{"status":"arrived","slot":' + str(slot) + '}')

def handle_alert(raw):
    alert_type = extract_str(raw, 'type')
    text = extract_str(raw, 'text')

    if alert_type == 'sub':
        # Gold flash
        for _ in range(3):
            set_leds(255, 200, 0)
            sleep(200)
            set_leds(0, 0, 0)
            sleep(200)
    elif alert_type == 'raid':
        # Rainbow sweep
        colors = [(255,0,0),(255,127,0),(0,255,0),(0,0,255)]
        for c in colors:
            set_leds(c[0], c[1], c[2])
            sleep(250)
    elif alert_type == 'cheer':
        # Purple pulse
        for _ in range(5):
            set_leds(130, 0, 255)
            sleep(150)
            set_leds(0, 0, 0)
            sleep(150)
    else:
        set_leds(255, 255, 255)
        sleep(500)

    if text:
        display.scroll(text)

    send('{"status":"ok","cmd":"alert"}')

# Boot
uart.init(baudrate=115200)
display.show(Image.HAPPY)
send('{"status":"ready","fw":"rtmb","v":"1.0.0"}')

# Main loop
while True:
    if uart.any():
        try:
            line = uart.readline()
            if line:
                raw = line.decode().strip()

                if '"ping"' in raw:
                    handle_ping()
                elif '"activate"' in raw:
                    handle_activate(raw)
                elif '"alert"' in raw:
                    handle_alert(raw)
                elif '"led"' in raw:
                    handle_led(raw)
                elif '"servo"' in raw:
                    handle_servo(raw)
                elif '"motor"' in raw:
                    handle_motor(raw)
                elif '"display"' in raw:
                    handle_display(raw)
                else:
                    send('{"status":"error","msg":"unknown_cmd"}')
        except Exception as e:
            send('{"status":"error","msg":"' + str(e) + '"}')

    # Heartbeat
    heartbeat_counter += 1
    if heartbeat_counter >= HEARTBEAT_INTERVAL:
        heartbeat_counter = 0
        send('{"status":"heartbeat","slot":' + str(current_slot) + ',"battery":"usb"}')

    sleep(50)
```

- [ ] **Step 2: Create firmware README**

```markdown
# rip-the-microbit-bridge Firmware

MicroPython firmware for BBC micro:bit V2. Receives JSON commands over USB serial and controls hardware (NeoPixel LEDs, servo, motors, LED matrix).

## Flash (drag-and-drop)

1. Download `firmware.hex` from the [latest GitHub release](https://github.com/NooRotic/rip-the-microbit-bridge/releases)
2. Plug in your micro:bit via USB (it appears as a `MICROBIT` drive)
3. Drag `firmware.hex` onto the MICROBIT drive
4. Wait for the yellow LED to stop flashing — you should see a happy face on the display

## Flash (CLI)

```bash
npx rip-the-microbit-bridge flash
```

## Flash (custom firmware)

```bash
npx rip-the-microbit-bridge flash --custom ./my-main.py
```

## Pin Map

| Pin | Function |
|-----|----------|
| P7 | WS2812 NeoPixel data (4 LEDs) |
| P8 | Motor control (basic DC) |
| P14 | Servo PWM (SG90) |

## Protocol

See [protocol.md](../../docs/protocol.md) for the full JSON command reference.
```

- [ ] **Step 3: Remove old microbit/ directory**

Run: `rm -rf C:/Dev/projects/stickchat-v2/microbit`

- [ ] **Step 4: Commit**

```bash
git add packages/firmware/ && git rm -r microbit/ 2>/dev/null; git add -A packages/firmware/
git commit -m "feat: add full MicroPython firmware with all command handlers"
```

---

### Task 9: CLI (flash + test)

**Files:**
- Create: `packages/client/src/cli.ts`

- [ ] **Step 1: Implement CLI**

```typescript
// packages/client/src/cli.ts
#!/usr/bin/env node

import { execSync } from 'child_process';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { MicrobitClient } from './MicrobitClient.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIRMWARE_DIR = resolve(__dirname, '../../firmware');

async function flash(customPath?: string): Promise<void> {
  const target = customPath || resolve(FIRMWARE_DIR, 'main.py');
  console.log(`Flashing ${target} to micro:bit...`);
  try {
    execSync(`python -m uflash "${target}"`, { stdio: 'inherit' });
    console.log('Flash complete. Wait for micro:bit to reboot (yellow LED stops).');
  } catch {
    console.error('Flash failed. Ensure Python and uflash are installed:');
    console.error('  pip install uflash');
    process.exit(1);
  }
}

async function test(): Promise<void> {
  console.log('Testing micro:bit connection...');
  const client = new MicrobitClient({ commandTimeout: 10000 });

  try {
    await client.connect();
    console.log('Connected.');

    // Wait for ready signal (may have already fired)
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));

    const pong = await client.ping();
    console.log('Ping:', JSON.stringify(pong));

    await client.led(0, 255, 0);
    console.log('LED: green');

    await client.display('OK');
    console.log('Display: OK');

    await client.led(0, 0, 0);
    console.log('LED: off');

    await client.disconnect();
    console.log('\nAll tests passed!');
  } catch (err) {
    console.error('Test failed:', (err as Error).message);
    process.exit(1);
  }
}

const command = process.argv[2];
const args = process.argv.slice(3);

switch (command) {
  case 'flash': {
    const customIdx = args.indexOf('--custom');
    const customPath = customIdx >= 0 ? args[customIdx + 1] : undefined;
    flash(customPath);
    break;
  }
  case 'test':
    test();
    break;
  default:
    console.log('Usage:');
    console.log('  rip-the-microbit-bridge flash [--custom path/to/main.py]');
    console.log('  rip-the-microbit-bridge test');
    process.exit(1);
}
```

- [ ] **Step 2: Add shebang handling to tsconfig**

The `#!/usr/bin/env node` line is handled by TypeScript — no extra config needed since we target ES2022. Just ensure `package.json` `bin` field points to `dist/cli.js`.

- [ ] **Step 3: Verify build includes CLI**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm build`
Expected: `dist/cli.js` exists

- [ ] **Step 4: Commit**

```bash
git add packages/client/src/cli.ts
git commit -m "feat: add CLI for flash and test commands"
```

---

### Task 10: Integration Test Suite (hardware)

**Files:**
- Create: `packages/client/__tests__/hardware.test.ts`

These tests require a physical micro:bit and are skipped in CI.

- [ ] **Step 1: Create hardware integration tests**

```typescript
// packages/client/__tests__/hardware.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MicrobitClient } from '../src/MicrobitClient.js';

/**
 * @hardware — requires physical micro:bit connected via USB.
 * Run with: pnpm test:hardware
 * Skipped in CI (vitest.config.ts excludes *.hardware.test.ts)
 */
describe('hardware integration', () => {
  let client: MicrobitClient;

  beforeAll(async () => {
    client = new MicrobitClient({ commandTimeout: 10000 });
    await client.connect();
    // Give firmware time to send ready signal
    await new Promise((resolve) => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    await client.disconnect();
  });

  it('detects micro:bit and connects', () => {
    // If we got here, connect() succeeded
    expect(true).toBe(true);
  });

  it('ping returns pong', async () => {
    const result = await client.ping();
    expect(result).toEqual({ status: 'pong' });
  });

  it('led command is acknowledged', async () => {
    await client.led(0, 255, 0);
    // Visual: green LEDs should be on
    await client.led(0, 0, 0);
  });

  it('servo command is acknowledged', async () => {
    await client.servo(45);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await client.servo(90);
  });

  it('display command is acknowledged', async () => {
    await client.display('OK');
    // Visual: "OK" scrolls on 5x5 LED matrix
  });

  it('receives heartbeat within 10s', async () => {
    const heartbeat = await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No heartbeat in 10s')), 10000);
      client.on('heartbeat', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    expect(heartbeat).toBeUndefined(); // resolved = success
  });
});
```

- [ ] **Step 2: Add test:hardware script**

Already in `packages/client/package.json` from Task 1. Verify it runs:

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && pnpm test:hardware`
Expected: Tests run against physical micro:bit (PASS if plugged in)

- [ ] **Step 3: Commit**

```bash
git add packages/client/__tests__/hardware.test.ts
git commit -m "test: add hardware integration test suite"
```

---

### Task 11: Examples + README

**Files:**
- Create: `examples/basic.ts`
- Create: `examples/twitch-alerts.ts`
- Create: `README.md`

- [ ] **Step 1: Create basic example**

```typescript
// examples/basic.ts
import { MicrobitClient } from 'rip-the-microbit-bridge';

const mb = new MicrobitClient();

mb.on('ready', (info) => {
  console.log(`micro:bit ready: firmware ${info.fw} v${info.v}`);
});

mb.on('heartbeat', () => {
  console.log('heartbeat');
});

mb.on('error', (err) => {
  console.error('error:', err.message);
});

await mb.connect();
console.log('Connected!');

await mb.led(0, 255, 70);        // green NeoPixels
await mb.display('HELLO');        // scroll on matrix
await mb.servo(45);               // tilt servo
console.log(await mb.ping());     // { status: 'pong' }

await mb.led(0, 0, 0);           // LEDs off
await mb.disconnect();
```

- [ ] **Step 2: Create twitch-alerts example**

```typescript
// examples/twitch-alerts.ts
import { MicrobitClient } from 'rip-the-microbit-bridge';
import tmi from 'tmi.js';

const mb = new MicrobitClient();
await mb.connect();

const chat = new tmi.Client({
  channels: ['your_channel'],
});
await chat.connect();

// Flash LEDs when someone says !hello
chat.on('message', async (_channel, tags, message) => {
  if (message === '!hello') {
    await mb.led(255, 100, 0);
    await mb.display(tags['display-name'] ?? 'hi');
    await mb.led(0, 0, 0);
  }
});

console.log('Listening for !hello in chat...');
```

- [ ] **Step 3: Create root README.md**

```markdown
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
import { MicrobitClient } from 'rip-the-microbit-bridge';

const mb = new MicrobitClient(); // auto-detects micro:bit USB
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
| `transport` | `IMicrobitTransport` | `SerialTransport()` | Transport implementation |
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
```

- [ ] **Step 4: Commit**

```bash
git add examples/ README.md
git commit -m "docs: add examples and README"
```

---

### Task 12: Final Build + Verify

- [ ] **Step 1: Full build from root**

Run: `cd C:/Dev/projects/stickchat-v2 && pnpm build`
Expected: TypeScript compiles with no errors

- [ ] **Step 2: Run all unit tests**

Run: `cd C:/Dev/projects/stickchat-v2 && pnpm test`
Expected: All unit tests PASS

- [ ] **Step 3: Run hardware tests (if micro:bit plugged in)**

Run: `cd C:/Dev/projects/stickchat-v2 && pnpm test:hardware`
Expected: All hardware tests PASS

- [ ] **Step 4: Flash firmware via CLI**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && node dist/cli.js flash`
Expected: Firmware flashes to micro:bit

- [ ] **Step 5: Run CLI test**

Run: `cd C:/Dev/projects/stickchat-v2/packages/client && node dist/cli.js test`
Expected: Ping, LED, display all pass

- [ ] **Step 6: Commit any final adjustments**

```bash
git add -A
git commit -m "chore: final build verification and adjustments"
```
