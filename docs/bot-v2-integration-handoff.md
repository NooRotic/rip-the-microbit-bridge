# RipTheAI Bot v2 Integration Handoff

**From:** `rip-the-microbit-bridge` (this repo)
**To:** `C:\Dev\projects\RipTheAI_bot\riptheai-bot-v2` (bot repo)
**Date:** 2026-04-22

## Preflight Checks

- [ ] `rip-the-microbit-bridge` is published to npm (or use `file:` path for local dev)
- [ ] micro:bit V2 is plugged into the bot PC (FlowZ) via USB
- [ ] micro:bit has bridge firmware flashed (`npx rip-the-microbit-bridge flash`)
- [ ] Serial port is not in use by another app

## Install

```bash
cd C:\Dev\projects\RipTheAI_bot\riptheai-bot-v2
npm install rip-the-microbit-bridge
```

Or for local development before npm publish:

```bash
npm install file:../../stickchat-v2/packages/client
```

## Task 1: Create MicrobitService

**File:** `backend/src/services/microbitService.ts`

Thin wrapper around `MicrobitClient` that follows the bot's service pattern (extends EventEmitter, receives deps via constructor).

```typescript
import { MicrobitClient, SerialTransport } from 'rip-the-microbit-bridge';
import type { ActivateOptions, AlertOptions } from 'rip-the-microbit-bridge';
import { EventEmitter } from 'events';

export class MicrobitService extends EventEmitter {
  private client: MicrobitClient;

  constructor() {
    super();
    this.client = new MicrobitClient({ transport: new SerialTransport() });

    this.client.on('ready', (info) => this.emit('ready', info));
    this.client.on('arrived', (data) => this.emit('arrived', data));
    this.client.on('heartbeat', () => this.emit('heartbeat'));
    this.client.on('error', (err) => this.emit('error', err));
    this.client.on('disconnect', () => this.emit('disconnect'));
    this.client.on('reconnect', () => this.emit('reconnect'));
  }

  async initialize(): Promise<void> {
    await this.client.connect();
  }

  async shutdown(): Promise<void> {
    await this.client.disconnect();
  }

  async activate(slot: number, color: [number, number, number], text: string): Promise<void> {
    await this.client.activate({ slot, color, text });
  }

  async alert(type: 'sub' | 'raid' | 'cheer' | 'custom', text: string): Promise<void> {
    await this.client.alert({ type, text });
  }

  async led(r: number, g: number, b: number): Promise<void> {
    await this.client.led(r, g, b);
  }

  async servo(angle: number): Promise<void> {
    await this.client.servo(angle);
  }

  async display(text: string): Promise<void> {
    await this.client.display(text);
  }
}
```

## Task 2: Register in DI Container

**File:** `backend/src/container.ts`

Add to imports:
```typescript
import { MicrobitService } from './services/microbitService.js';
```

Add to `ContainerCradle` interface:
```typescript
microbitService: MicrobitService;
```

Add to container registration (inside `createAppContainer()`):
```typescript
microbitService: asClass(MicrobitService).singleton(),
```

## Task 3: Wire Events

**File:** `backend/src/lifecycle/event-wiring.ts`

```typescript
// Microbit → event bus
const microbitService = container.resolve<MicrobitService>('microbitService');

microbitService.on('arrived', (data: { slot: number }) => {
  eventBus.emit('stickchat:arrived', data).catch(err => wireLog.debug({ err }, 'event emit failed'));
  eventBus.emit('ws:broadcast', { type: 'stickchat_arrived', data }).catch(err => wireLog.debug({ err }, 'event emit failed'));
});

microbitService.on('disconnect', () => {
  wireLog.warn('micro:bit disconnected');
});

microbitService.on('reconnect', () => {
  wireLog.info('micro:bit reconnected');
});
```

## Task 4: Add Event Types

**File:** `backend/src/event-bus.ts`

Add to `EventMap`:
```typescript
'stickchat:arrived': { slot: number };
'stickchat:activate': { slot: number; user: string };
'stickchat:complete': { slot: number };
```

## Task 5: Initialize in Bootstrap

**File:** `backend/src/bootstrap.ts`

After container creation, in the post-construction wiring section:
```typescript
// Microbit
const microbitService = container.resolve<MicrobitService>('microbitService');
try {
  await microbitService.initialize();
  bootLog.info('micro:bit connected');
} catch (err) {
  bootLog.warn({ err }, 'micro:bit not connected — hardware features disabled');
}
```

The try/catch ensures the bot starts even if no micro:bit is plugged in.

## Task 6: Create StickChatService (future)

This is the Twitch-specific layer that maps chatters to stick positions. Depends on:
- Slot configuration (`config/stickchat.config.ts`)
- Chat event listener (chat:message -> lookup slot -> MicrobitService.activate())
- Queue/debounce logic
- OBS scene switching

Not needed for initial hardware integration -- add after MicrobitService is working.

## Success Criteria

- [ ] Bot starts without micro:bit plugged in (graceful fallback)
- [ ] Bot starts with micro:bit plugged in (logs "micro:bit connected")
- [ ] `!test-microbit` chat command triggers LED flash (manual verification)
- [ ] Twitch sub event triggers alert animation on micro:bit
- [ ] `stickchat:arrived` event reaches frontend via WebSocket

## Architecture Reference

The bot uses:
- **Awilix** CLASSIC injection mode (resolve by constructor param name)
- **Emittery** event bus with `domain:action` naming
- Services extend **EventEmitter**, wired via `event-wiring.ts`
- **Fastify** HTTP server, **WebSocketManager** broadcasts `ws:broadcast` events

Full design spec: `docs/superpowers/specs/2026-04-22-rip-the-microbit-bridge-design.md`
