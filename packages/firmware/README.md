# rip-the-microbit-bridge Firmware

MicroPython firmware for BBC micro:bit V2. Receives JSON commands over USB serial and controls hardware.

## Flash (drag-and-drop)

1. Download `firmware.hex` from the [latest GitHub release](https://github.com/NooRotic/rip-the-microbit-bridge/releases)
2. Plug in your micro:bit via USB (appears as `MICROBIT` drive)
3. Drag `firmware.hex` onto the MICROBIT drive
4. Wait for yellow LED to stop flashing

## Flash (CLI)

```bash
npx rip-the-microbit-bridge flash
```

## Pin Map

| Pin | Function |
|-----|----------|
| P7 | WS2812 NeoPixel data (4 LEDs) |
| P8 | Motor control (basic DC) |
| P14 | Servo PWM (SG90) |
