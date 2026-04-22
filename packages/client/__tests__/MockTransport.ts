import type { IMicrobitTransport, TransportEvents } from '../src/transport/ITransport.js';

type Listener<K extends keyof TransportEvents> = TransportEvents[K];

export class MockTransport implements IMicrobitTransport {
  connected = false;
  sent: string[] = [];
  private listeners: { [K in keyof TransportEvents]?: Listener<K>[] } = {};

  async connect(): Promise<void> { this.connected = true; }
  async disconnect(): Promise<void> { this.connected = false; }
  async send(data: string): Promise<void> { this.sent.push(data); }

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
