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
      this.serialPort = new SerialPort({ path: portPath, baudRate: this.options.baudRate, autoOpen: false });
    } catch {
      throw new PortAccessError(portPath);
    }
    this.parser = this.serialPort.pipe(new ReadlineParser({ delimiter: '\n' }));
    this.parser.on('data', (line: string) => { this.emit('data', line); });
    this.serialPort.on('error', (err: Error) => { this.emit('error', err); });
    this.serialPort.on('close', () => {
      this.connected = false;
      if (!this.intentionalClose && this.options.reconnect) {
        this.emit('disconnect');
        this.scheduleReconnect();
      }
    });
    return new Promise<void>((resolve, reject) => {
      this.serialPort!.open((err) => {
        if (err) reject(new PortAccessError(portPath));
        else { this.connected = true; this.intentionalClose = false; resolve(); }
      });
    });
  }

  async disconnect(): Promise<void> {
    this.intentionalClose = true;
    if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); this.reconnectTimer = null; }
    return new Promise<void>((resolve) => {
      if (this.serialPort?.isOpen) {
        this.serialPort.close(() => { this.connected = false; resolve(); });
      } else { this.connected = false; resolve(); }
    });
  }

  async send(data: string): Promise<void> {
    if (!this.serialPort?.isOpen) throw new Error('Transport not connected');
    return new Promise<void>((resolve, reject) => {
      this.serialPort!.write(data, (err) => { if (err) reject(err); else resolve(); });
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
    const microbit = ports.find(p => p.vendorId?.toUpperCase() === MICROBIT_VID && p.productId?.toUpperCase() === MICROBIT_PID);
    if (!microbit) throw new MicrobitNotFoundError(ports.map(p => p.path));
    return microbit.path;
  }

  private scheduleReconnect(): void {
    this.reconnectTimer = setTimeout(async () => {
      try { await this.connect(); } catch { this.scheduleReconnect(); }
    }, this.options.reconnectInterval);
  }
}
