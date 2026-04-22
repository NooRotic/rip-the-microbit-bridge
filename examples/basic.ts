import { MicrobitClient, SerialTransport } from 'rip-the-microbit-bridge';

const mb = new MicrobitClient({ transport: new SerialTransport() });

mb.on('ready', (info) => {
  console.log(`micro:bit ready: firmware ${info.fw} v${info.v}`);
});

mb.on('heartbeat', () => {
  console.log('heartbeat');
});

mb.on('error', (err) => {
  console.error('error:', err.message);
});

await mb.connect();
console.log('Connected!');

await mb.led(0, 255, 70);
await mb.display('HELLO');
await mb.servo(45);
console.log(await mb.ping());

await mb.led(0, 0, 0);
await mb.disconnect();
