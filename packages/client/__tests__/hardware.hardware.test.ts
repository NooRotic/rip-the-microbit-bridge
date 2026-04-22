import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MicrobitClient } from '../src/MicrobitClient.js';
import { SerialTransport } from '../src/transport/SerialTransport.js';

describe('hardware integration', () => {
  let client: MicrobitClient;

  beforeAll(async () => {
    client = new MicrobitClient({
      transport: new SerialTransport(),
      commandTimeout: 10000,
    });
    await client.connect();
    await new Promise((resolve) => setTimeout(resolve, 1000));
  });

  afterAll(async () => {
    await client.disconnect();
  });

  it('detects micro:bit and connects', () => {
    expect(true).toBe(true);
  });

  it('ping returns pong', async () => {
    const result = await client.ping();
    expect(result).toEqual({ status: 'pong' });
  });

  it('led command is acknowledged', async () => {
    await client.led(0, 255, 0);
    await client.led(0, 0, 0);
  });

  it('servo command is acknowledged', async () => {
    await client.servo(45);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await client.servo(90);
  });

  it('display command is acknowledged', async () => {
    await client.display('OK');
  });

  it('receives heartbeat within 10s', async () => {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No heartbeat in 10s')), 10000);
      client.on('heartbeat', () => { clearTimeout(timer); resolve(); });
    });
  });
});
