export { MicrobitClient, type MicrobitClientOptions } from './MicrobitClient.js';
export { SerialTransport, type SerialTransportOptions } from './transport/SerialTransport.js';
export type { IMicrobitTransport, TransportEvents } from './transport/ITransport.js';
export type { ActivateOptions, AlertOptions } from './protocol/commands.js';
export type { MicrobitResponse, ReadyResponse, PongResponse, OkResponse, ArrivedResponse, HeartbeatResponse, ErrorResponse } from './protocol/responses.js';
export { MicrobitNotFoundError, PortAccessError, CommandTimeoutError, FirmwareError } from './errors.js';
