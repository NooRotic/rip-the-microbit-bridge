"""rip-the-microbit-bridge firmware v1.0.0"""
from microbit import *
import neopixel

np = neopixel.NeoPixel(pin7, 4)
HEARTBEAT_INTERVAL = 100
heartbeat_counter = 0
current_slot = 0

def send(msg):
    uart.write(msg + '\n')

def set_leds(r, g, b):
    for i in range(4):
        np[i] = (r, g, b)
    np.show()

def extract_int(raw, key):
    needle = '"' + key + '":'
    start = raw.find(needle)
    if start < 0:
        return 0
    start += len(needle)
    end = start
    while end < len(raw) and (raw[end].isdigit() or raw[end] == '-'):
        end += 1
    return int(raw[start:end]) if end > start else 0

def extract_str(raw, key):
    needle = '"' + key + '":"'
    start = raw.find(needle)
    if start < 0:
        return ''
    start += len(needle)
    end = raw.find('"', start)
    return raw[start:end] if end > start else ''

def extract_color(raw):
    start = raw.find('"color":[')
    if start < 0:
        return (0, 0, 0)
    start += 9
    end = raw.find(']', start)
    parts = raw[start:end].split(',')
    if len(parts) == 3:
        return (int(parts[0]), int(parts[1]), int(parts[2]))
    return (0, 0, 0)

def handle_ping():
    send('{"status":"pong"}')
    display.show(Image.YES)
    sleep(300)
    display.show(Image.HAPPY)

def handle_led(raw):
    r = extract_int(raw, 'r')
    g = extract_int(raw, 'g')
    b = extract_int(raw, 'b')
    set_leds(r, g, b)
    send('{"status":"ok","cmd":"led"}')

def handle_servo(raw):
    angle = extract_int(raw, 'angle')
    pin14.write_analog(int(26 + (angle / 180) * 102))
    send('{"status":"ok","cmd":"servo"}')

def handle_motor(raw):
    speed = extract_int(raw, 'speed')
    duration = extract_int(raw, 'duration')
    pin8.write_analog(int(speed * 10.23))
    sleep(duration)
    pin8.write_analog(0)
    send('{"status":"ok","cmd":"motor"}')

def handle_display(raw):
    text = extract_str(raw, 'text')
    if text:
        display.scroll(text)
    send('{"status":"ok","cmd":"display"}')

def handle_activate(raw):
    global current_slot
    slot = extract_int(raw, 'slot')
    color = extract_color(raw)
    text = extract_str(raw, 'text')
    current_slot = slot
    if slot > 0:
        pin8.write_analog(512)
        sleep(slot * 200)
        pin8.write_analog(0)
    set_leds(color[0], color[1], color[2])
    pin14.write_analog(77)
    sleep(500)
    if text:
        display.scroll(text)
    send('{"status":"arrived","slot":' + str(slot) + '}')

def handle_alert(raw):
    alert_type = extract_str(raw, 'type')
    text = extract_str(raw, 'text')
    if alert_type == 'sub':
        for _ in range(3):
            set_leds(255, 200, 0)
            sleep(200)
            set_leds(0, 0, 0)
            sleep(200)
    elif alert_type == 'raid':
        colors = [(255,0,0),(255,127,0),(0,255,0),(0,0,255)]
        for c in colors:
            set_leds(c[0], c[1], c[2])
            sleep(250)
    elif alert_type == 'cheer':
        for _ in range(5):
            set_leds(130, 0, 255)
            sleep(150)
            set_leds(0, 0, 0)
            sleep(150)
    else:
        set_leds(255, 255, 255)
        sleep(500)
    if text:
        display.scroll(text)
    send('{"status":"ok","cmd":"alert"}')

uart.init(baudrate=115200)
display.show(Image.HAPPY)
send('{"status":"ready","fw":"rtmb","v":"1.0.0"}')

while True:
    if uart.any():
        try:
            line = uart.readline()
            if line:
                raw = line.decode().strip()
                if '"ping"' in raw:
                    handle_ping()
                elif '"activate"' in raw:
                    handle_activate(raw)
                elif '"alert"' in raw:
                    handle_alert(raw)
                elif '"led"' in raw:
                    handle_led(raw)
                elif '"servo"' in raw:
                    handle_servo(raw)
                elif '"motor"' in raw:
                    handle_motor(raw)
                elif '"display"' in raw:
                    handle_display(raw)
                else:
                    send('{"status":"error","msg":"unknown_cmd"}')
        except Exception as e:
            send('{"status":"error","msg":"' + str(e) + '"}')
    heartbeat_counter += 1
    if heartbeat_counter >= HEARTBEAT_INTERVAL:
        heartbeat_counter = 0
        send('{"status":"heartbeat","slot":' + str(current_slot) + ',"battery":"usb"}')
    sleep(50)
