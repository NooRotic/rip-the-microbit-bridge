export interface ReadyResponse { status: 'ready'; fw: string; v: string; }
export interface PongResponse { status: 'pong'; }
export interface OkResponse { status: 'ok'; cmd: string; }
export interface ArrivedResponse { status: 'arrived'; slot: number; }
export interface HeartbeatResponse { status: 'heartbeat'; slot: number; battery: string; }
export interface ErrorResponse { status: 'error'; msg: string; }

export type MicrobitResponse =
  | ReadyResponse
  | PongResponse
  | OkResponse
  | ArrivedResponse
  | HeartbeatResponse
  | ErrorResponse;

export function parseResponse(line: string): MicrobitResponse | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed) as MicrobitResponse;
  } catch {
    return null;
  }
}
