import { EventEmitter } from 'events';
import type { IMicrobitTransport } from './transport/ITransport.js';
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
  commandTimeout?: number;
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
    this.transport = options.transport ?? (() => { throw new Error('No transport provided'); })();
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
    return this.sendAndWait(buildPingCommand(), 'ping') as Promise<{ status: 'pong' }>;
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
    if (parsed.status === 'ready') {
      this.emit('ready', { fw: parsed.fw, v: parsed.v });
      return;
    }
    if (parsed.status === 'heartbeat') {
      this.emit('heartbeat');
      return;
    }
    if (parsed.status === 'error') {
      if (this.pending) {
        clearTimeout(this.pending.timer);
        this.pending.reject(new FirmwareError(parsed.msg));
        this.pending = null;
      }
      return;
    }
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
