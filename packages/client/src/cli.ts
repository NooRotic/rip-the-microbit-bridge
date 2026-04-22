#!/usr/bin/env node

import { execSync } from 'child_process';
import { resolve } from 'path';
import { MicrobitClient } from './MicrobitClient.js';
import { SerialTransport } from './transport/SerialTransport.js';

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
  const client = new MicrobitClient({ transport: new SerialTransport(), commandTimeout: 10000 });
  try {
    await client.connect();
    console.log('Connected.');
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
