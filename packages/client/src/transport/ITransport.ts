export interface TransportEvents {
  data: (line: string) => void;
  error: (err: Error) => void;
  disconnect: () => void;
}

export interface IMicrobitTransport {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  send(data: string): Promise<void>;
  on<K extends keyof TransportEvents>(event: K, cb: TransportEvents[K]): void;
  off<K extends keyof TransportEvents>(event: K, cb: TransportEvents[K]): void;
  readonly connected: boolean;
}
