export class MicrobitNotFoundError extends Error {
  readonly name = 'MicrobitNotFoundError';
  constructor(public readonly scannedPorts: string[]) {
    super(`No micro:bit found. Scanned ports: [${scannedPorts.join(', ')}]. Expected VID 0x0D28 (ARM/mbed). Is the micro:bit plugged in?`);
  }
}

export class PortAccessError extends Error {
  readonly name = 'PortAccessError';
  constructor(public readonly port: string) {
    super(`Cannot open port ${port}. Is another application using it? Close any other serial monitors and try again.`);
  }
}

export class CommandTimeoutError extends Error {
  readonly name = 'CommandTimeoutError';
  constructor(public readonly command: string, public readonly timeout: number) {
    super(`Command "${command}" timed out after ${timeout}ms. The micro:bit may be busy or disconnected.`);
  }
}

export class FirmwareError extends Error {
  readonly name = 'FirmwareError';
  constructor(public readonly firmwareMessage: string) {
    super(`Firmware error: ${firmwareMessage}`);
  }
}
