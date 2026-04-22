import { MicrobitClient, SerialTransport } from 'rip-the-microbit-bridge';
import tmi from 'tmi.js';

const mb = new MicrobitClient({ transport: new SerialTransport() });
await mb.connect();

const chat = new tmi.Client({
  channels: ['your_channel'],
});
await chat.connect();

chat.on('message', async (_channel, tags, message) => {
  if (message === '!hello') {
    await mb.led(255, 100, 0);
    await mb.display(tags['display-name'] ?? 'hi');
    await mb.led(0, 0, 0);
  }
});

console.log('Listening for !hello in chat...');
