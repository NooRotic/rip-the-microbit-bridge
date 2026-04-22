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
import { parseResponse } from '../src/protocol/responses.js';

// ── Command builders ────────────────────────────────────────────────────────

describe('buildPingCommand', () => {
  it('returns ping JSON with newline', () => {
    expect(buildPingCommand()).toBe('{"cmd":"ping"}\n');
  });
});

describe('buildLedCommand', () => {
  it('builds a led command with r/g/b fields', () => {
    expect(buildLedCommand(255, 0, 128)).toBe('{"cmd":"led","r":255,"g":0,"b":128}\n');
  });

  it('handles all-zero values', () => {
    expect(buildLedCommand(0, 0, 0)).toBe('{"cmd":"led","r":0,"g":0,"b":0}\n');
  });
});

describe('buildServoCommand', () => {
  it('builds a servo command with angle', () => {
    expect(buildServoCommand(90)).toBe('{"cmd":"servo","angle":90}\n');
  });

  it('handles zero angle', () => {
    expect(buildServoCommand(0)).toBe('{"cmd":"servo","angle":0}\n');
  });
});

describe('buildMotorCommand', () => {
  it('builds a motor command with speed and duration', () => {
    expect(buildMotorCommand(100, 500)).toBe('{"cmd":"motor","speed":100,"duration":500}\n');
  });

  it('handles negative speed', () => {
    expect(buildMotorCommand(-50, 200)).toBe('{"cmd":"motor","speed":-50,"duration":200}\n');
  });
});

describe('buildDisplayCommand', () => {
  it('builds a display command with text', () => {
    expect(buildDisplayCommand('hello')).toBe('{"cmd":"display","text":"hello"}\n');
  });

  it('handles empty string', () => {
    expect(buildDisplayCommand('')).toBe('{"cmd":"display","text":""}\n');
  });
});

describe('buildActivateCommand', () => {
  it('builds an activate command with slot, color, and text', () => {
    const result = buildActivateCommand({ slot: 1, color: [255, 100, 0], text: 'Sub!' });
    expect(result).toBe('{"cmd":"activate","slot":1,"color":[255,100,0],"text":"Sub!"}\n');
  });

  it('handles slot 0 with black color', () => {
    const result = buildActivateCommand({ slot: 0, color: [0, 0, 0], text: '' });
    expect(result).toBe('{"cmd":"activate","slot":0,"color":[0,0,0],"text":""}\n');
  });
});

describe('buildAlertCommand', () => {
  it('builds an alert command for sub type', () => {
    expect(buildAlertCommand({ type: 'sub', text: 'New sub!' }))
      .toBe('{"cmd":"alert","type":"sub","text":"New sub!"}\n');
  });

  it('builds an alert command for raid type', () => {
    expect(buildAlertCommand({ type: 'raid', text: '50 raiders!' }))
      .toBe('{"cmd":"alert","type":"raid","text":"50 raiders!"}\n');
  });

  it('builds an alert command for cheer type', () => {
    expect(buildAlertCommand({ type: 'cheer', text: '100 bits' }))
      .toBe('{"cmd":"alert","type":"cheer","text":"100 bits"}\n');
  });

  it('builds an alert command for custom type', () => {
    expect(buildAlertCommand({ type: 'custom', text: 'test' }))
      .toBe('{"cmd":"alert","type":"custom","text":"test"}\n');
  });
});

describe('buildRawCommand', () => {
  it('serializes an arbitrary payload with trailing newline', () => {
    const result = buildRawCommand({ cmd: 'special', x: 42 });
    expect(result).toBe('{"cmd":"special","x":42}\n');
  });

  it('handles nested objects', () => {
    const result = buildRawCommand({ cmd: 'test', data: { a: 1 } });
    expect(result).toBe('{"cmd":"test","data":{"a":1}}\n');
  });
});

// ── Response parser ──────────────────────────────────────────────────────────

describe('parseResponse', () => {
  it('parses a ready response', () => {
    const result = parseResponse('{"status":"ready","fw":"v1.2.3","v":"1"}');
    expect(result).toEqual({ status: 'ready', fw: 'v1.2.3', v: '1' });
  });

  it('parses a pong response', () => {
    const result = parseResponse('{"status":"pong"}');
    expect(result).toEqual({ status: 'pong' });
  });

  it('parses an ok response', () => {
    const result = parseResponse('{"status":"ok","cmd":"led"}');
    expect(result).toEqual({ status: 'ok', cmd: 'led' });
  });

  it('parses an arrived response', () => {
    const result = parseResponse('{"status":"arrived","slot":2}');
    expect(result).toEqual({ status: 'arrived', slot: 2 });
  });

  it('parses a heartbeat response', () => {
    const result = parseResponse('{"status":"heartbeat","slot":1,"battery":"87%"}');
    expect(result).toEqual({ status: 'heartbeat', slot: 1, battery: '87%' });
  });

  it('parses an error response', () => {
    const result = parseResponse('{"status":"error","msg":"unknown cmd"}');
    expect(result).toEqual({ status: 'error', msg: 'unknown cmd' });
  });

  it('returns null for garbled data', () => {
    expect(parseResponse('not json at all')).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(parseResponse('')).toBeNull();
  });

  it('returns null for whitespace-only string', () => {
    expect(parseResponse('   ')).toBeNull();
  });

  it('handles trailing whitespace/newline on valid JSON', () => {
    const result = parseResponse('{"status":"pong"}\n');
    expect(result).toEqual({ status: 'pong' });
  });

  it('handles leading whitespace on valid JSON', () => {
    const result = parseResponse('  {"status":"pong"}  ');
    expect(result).toEqual({ status: 'pong' });
  });
});
