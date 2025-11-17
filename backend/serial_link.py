import serial
import serial.tools.list_ports
import threading
import re
from config import load_config

ser = None
lock = threading.Lock()
latest_value = None   # nilai terakhir yg dibaca
_reader_thread = None

def connect_scale():
    global ser, _reader_thread
    cfg = load_config()
    port = cfg["serial"]["port"]
    baud = cfg["serial"].get("baudrate", 9600)

    try:
        ser = serial.Serial(port, baud, timeout=1)

        # Start reader thread sekali saja
        if not _reader_thread or not _reader_thread.is_alive():
            _reader_thread = threading.Thread(target=_reader_loop, daemon=True)
            _reader_thread.start()
        print(f"Timbangan terhubung di {port}")
        return True, f"Timbangan terhubung di {port}"
    except Exception as e:
        return False, str(e)

def parse_weight(raw: str):
    if not raw:
        return None
    match = re.search(r"[-+]?\d*[\.,]?\d+", raw)
    if not match:
        return None
    num_str = match.group(0).replace(",", ".")
    try:
        return float(num_str)
    except ValueError:
        return None

def _reader_loop():
    """Loop background: baca terus nilai timbangan"""
    global latest_value
    while True:
        if ser and ser.is_open:
            try:
                line = ser.readline().decode(errors="ignore").strip()
                val = parse_weight(line)
                if val is not None:
                    latest_value = val
            except Exception:
                pass

def read_scale():
    """Cukup ambil nilai terakhir"""
    global latest_value
    return latest_value

def scan_serial_ports():
    ports = serial.tools.list_ports.comports()
    return [{"device": p.device, "description": p.description} for p in ports]
