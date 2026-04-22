import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MicrobitClient } from '../src/MicrobitClient.js';
import { MockTransport } from './MockTransport.js';
import { CommandTimeoutError, FirmwareError } from '../src/errors.js';

const TIMEOUT = 500;

function makeClient(): { client: MicrobitClient; transport: MockTransport } {
  const transport = new MockTransport();
  const client = new MicrobitClient({ transport, commandTimeout: TIMEOUT });
  return { client, transport };
}

// ── 1. Lifecycle ──────────────────────────────────────────────────────────────

describe('MicrobitClient lifecycle', () => {
  it('connect() calls transport.connect() and sets connected', async () => {
    const { client, transport } = makeClient();
    expect(transport.connected).toBe(false);
    await client.connect();
    expect(transport.connected).toBe(true);
  });

  it('disconnect() calls transport.disconnect()', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    await client.disconnect();
    expect(transport.connected).toBe(false);
  });
});

// ── 2. ping ───────────────────────────────────────────────────────────────────

describe('MicrobitClient.ping()', () => {
  it('sends the correct JSON line', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.ping();
    transport.simulateData('{"status":"pong"}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"ping"}\n');
  });

  it('resolves with {status:"pong"} on pong response', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.ping();
    transport.simulateData('{"status":"pong"}');
    const result = await promise;
    expect(result).toEqual({ status: 'pong' });
  });

  it('rejects with CommandTimeoutError on timeout', async () => {
    const { client } = makeClient();
    await client.connect();
    await expect(client.ping()).rejects.toBeInstanceOf(CommandTimeoutError);
  }, TIMEOUT + 200);
});

// ── 3. led ────────────────────────────────────────────────────────────────────

describe('MicrobitClient.led()', () => {
  it('sends led command and resolves on ok', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.led(255, 0, 128);
    transport.simulateData('{"status":"ok","cmd":"led"}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"led","r":255,"g":0,"b":128}\n');
  });
});

// ── 4. servo ──────────────────────────────────────────────────────────────────

describe('MicrobitClient.servo()', () => {
  it('sends servo command and resolves on ok', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.servo(90);
    transport.simulateData('{"status":"ok","cmd":"servo"}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"servo","angle":90}\n');
  });
});

// ── 5. motor ──────────────────────────────────────────────────────────────────

describe('MicrobitClient.motor()', () => {
  it('sends motor command and resolves on ok', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.motor(80, 1000);
    transport.simulateData('{"status":"ok","cmd":"motor"}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"motor","speed":80,"duration":1000}\n');
  });
});

// ── 6. display ────────────────────────────────────────────────────────────────

describe('MicrobitClient.display()', () => {
  it('sends display command and resolves on ok', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.display('hello');
    transport.simulateData('{"status":"ok","cmd":"display"}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"display","text":"hello"}\n');
  });
});

// ── 7. activate ───────────────────────────────────────────────────────────────

describe('MicrobitClient.activate()', () => {
  it('sends activate command and resolves on arrived', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.activate({ slot: 3, color: [255, 0, 0], text: 'sub' });
    transport.simulateData('{"status":"arrived","slot":3}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"activate","slot":3,"color":[255,0,0],"text":"sub"}\n');
  });
});

// ── 8. alert ──────────────────────────────────────────────────────────────────

describe('MicrobitClient.alert()', () => {
  it('sends alert command and resolves on ok', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.alert({ type: 'raid', text: 'raided!' });
    transport.simulateData('{"status":"ok","cmd":"alert"}');
    await promise;
    expect(transport.sent[0]).toBe('{"cmd":"alert","type":"raid","text":"raided!"}\n');
  });
});

// ── 9. send (raw) ─────────────────────────────────────────────────────────────

describe('MicrobitClient.send()', () => {
  it('sends raw JSON and resolves on any response', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.send({ cmd: 'custom', foo: 'bar' });
    transport.simulateData('{"status":"ok","cmd":"custom"}');
    const result = await promise;
    expect(transport.sent[0]).toBe('{"cmd":"custom","foo":"bar"}\n');
    expect(result).toEqual({ status: 'ok', cmd: 'custom' });
  });
});

// ── 10. Events ────────────────────────────────────────────────────────────────

describe('MicrobitClient events', () => {
  it('emits "ready" when firmware sends ready response', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const readyHandler = vi.fn();
    client.on('ready', readyHandler);
    transport.simulateData('{"status":"ready","fw":"1.0","v":"2.0"}');
    expect(readyHandler).toHaveBeenCalledWith({ fw: '1.0', v: '2.0' });
  });

  it('emits "heartbeat" on heartbeat response', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const hbHandler = vi.fn();
    client.on('heartbeat', hbHandler);
    transport.simulateData('{"status":"heartbeat","slot":1,"battery":"high"}');
    expect(hbHandler).toHaveBeenCalled();
  });

  it('emits "arrived" on arrived response', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const arrivedHandler = vi.fn();
    client.on('arrived', arrivedHandler);
    transport.simulateData('{"status":"arrived","slot":3}');
    expect(arrivedHandler).toHaveBeenCalledWith({ slot: 3 });
  });

  it('emits "error" on garbled data', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const errHandler = vi.fn();
    client.on('error', errHandler);
    transport.simulateData('not-valid-json!!!');
    expect(errHandler).toHaveBeenCalledWith(expect.any(Error));
  });

  it('emits "disconnect" on transport disconnect', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const disconnectHandler = vi.fn();
    client.on('disconnect', disconnectHandler);
    transport.simulateDisconnect();
    expect(disconnectHandler).toHaveBeenCalled();
  });
});

// ── 11. Firmware error ────────────────────────────────────────────────────────

describe('MicrobitClient firmware error', () => {
  it('rejects pending command with FirmwareError on error response', async () => {
    const { client, transport } = makeClient();
    await client.connect();
    const promise = client.motor(100, 2000);
    transport.simulateData('{"status":"error","msg":"motor_stall"}');
    const err = await promise.catch(e => e);
    expect(err).toBeInstanceOf(FirmwareError);
    expect((err as FirmwareError).firmwareMessage).toBe('motor_stall');
  });
});
