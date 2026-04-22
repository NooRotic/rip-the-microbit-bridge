export interface ActivateOptions {
  slot: number;
  color: [number, number, number];
  text: string;
}

export interface AlertOptions {
  type: 'sub' | 'raid' | 'cheer' | 'custom';
  text: string;
}

export function buildPingCommand(): string {
  return '{"cmd":"ping"}\n';
}

export function buildLedCommand(r: number, g: number, b: number): string {
  return `{"cmd":"led","r":${r},"g":${g},"b":${b}}\n`;
}

export function buildServoCommand(angle: number): string {
  return `{"cmd":"servo","angle":${angle}}\n`;
}

export function buildMotorCommand(speed: number, duration: number): string {
  return `{"cmd":"motor","speed":${speed},"duration":${duration}}\n`;
}

export function buildDisplayCommand(text: string): string {
  return `{"cmd":"display","text":"${text}"}\n`;
}

export function buildActivateCommand(opts: ActivateOptions): string {
  return `{"cmd":"activate","slot":${opts.slot},"color":[${opts.color.join(',')}],"text":"${opts.text}"}\n`;
}

export function buildAlertCommand(opts: AlertOptions): string {
  return `{"cmd":"alert","type":"${opts.type}","text":"${opts.text}"}\n`;
}

export function buildRawCommand(payload: Record<string, unknown>): string {
  return JSON.stringify(payload) + '\n';
}
