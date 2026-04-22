import { describe, it, expect } from 'vitest';
import {
  MicrobitNotFoundError,
  PortAccessError,
  CommandTimeoutError,
  FirmwareError,
} from '../src/errors.js';

describe('MicrobitNotFoundError', () => {
  it('is an instance of Error', () => {
    const err = new MicrobitNotFoundError(['COM1', 'COM3']);
    expect(err).toBeInstanceOf(Error);
  });

  it('has correct name', () => {
    const err = new MicrobitNotFoundError([]);
    expect(err.name).toBe('MicrobitNotFoundError');
  });

  it('stores scannedPorts', () => {
    const ports = ['COM1', 'COM3'];
    const err = new MicrobitNotFoundError(ports);
    expect(err.scannedPorts).toEqual(['COM1', 'COM3']);
  });

  it('includes scanned ports in message', () => {
    const err = new MicrobitNotFoundError(['/dev/ttyACM0', '/dev/ttyUSB0']);
    expect(err.message).toContain('/dev/ttyACM0');
    expect(err.message).toContain('/dev/ttyUSB0');
  });

  it('mentions VID 0x0D28 in message', () => {
    const err = new MicrobitNotFoundError([]);
    expect(err.message).toContain('0x0D28');
  });

  it('handles empty ports array', () => {
    const err = new MicrobitNotFoundError([]);
    expect(err.scannedPorts).toEqual([]);
    expect(err.message).toContain('Scanned ports: []');
  });
});

describe('PortAccessError', () => {
  it('is an instance of Error', () => {
    const err = new PortAccessError('COM4');
    expect(err).toBeInstanceOf(Error);
  });

  it('has correct name', () => {
    const err = new PortAccessError('COM4');
    expect(err.name).toBe('PortAccessError');
  });

  it('stores port property', () => {
    const err = new PortAccessError('/dev/ttyACM0');
    expect(err.port).toBe('/dev/ttyACM0');
  });

  it('includes port name in message', () => {
    const err = new PortAccessError('COM5');
    expect(err.message).toContain('COM5');
  });

  it('message hints at closing other serial monitors', () => {
    const err = new PortAccessError('COM5');
    expect(err.message).toContain('serial');
  });
});

describe('CommandTimeoutError', () => {
  it('is an instance of Error', () => {
    const err = new CommandTimeoutError('ping', 3000);
    expect(err).toBeInstanceOf(Error);
  });

  it('has correct name', () => {
    const err = new CommandTimeoutError('ping', 3000);
    expect(err.name).toBe('CommandTimeoutError');
  });

  it('stores command property', () => {
    const err = new CommandTimeoutError('led', 5000);
    expect(err.command).toBe('led');
  });

  it('stores timeout property', () => {
    const err = new CommandTimeoutError('servo', 2500);
    expect(err.timeout).toBe(2500);
  });

  it('includes command name in message', () => {
    const err = new CommandTimeoutError('activate', 1000);
    expect(err.message).toContain('activate');
  });

  it('includes timeout value in message', () => {
    const err = new CommandTimeoutError('motor', 4000);
    expect(err.message).toContain('4000ms');
  });
});

describe('FirmwareError', () => {
  it('is an instance of Error', () => {
    const err = new FirmwareError('bad checksum');
    expect(err).toBeInstanceOf(Error);
  });

  it('has correct name', () => {
    const err = new FirmwareError('bad checksum');
    expect(err.name).toBe('FirmwareError');
  });

  it('stores firmwareMessage property', () => {
    const err = new FirmwareError('flash write failed');
    expect(err.firmwareMessage).toBe('flash write failed');
  });

  it('includes firmware message in error message', () => {
    const err = new FirmwareError('bad checksum');
    expect(err.message).toContain('bad checksum');
  });

  it('prefixes message with "Firmware error:"', () => {
    const err = new FirmwareError('something broke');
    expect(err.message).toMatch(/^Firmware error:/);
  });
});
