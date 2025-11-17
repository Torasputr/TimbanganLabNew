import json
from pathlib import Path

CONFIG_FILE = Path("config.json")

# default config
DEFAULT_CONFIG = {
    "mode": "serial",
    "serial": {"port": "COM3", "baudrate": 9600},
    "bluetooth": {"name": "", "addr": ""},
    "toleransi": 0.5,       # mg
    "stable_time": 3000     # ms
}


def load_config():
    if CONFIG_FILE.exists():
        with open(CONFIG_FILE, "r") as f:
            return json.load(f)
    return DEFAULT_CONFIG

def save_config(cfg):
    with open(CONFIG_FILE, "w") as f:
        json.dump(cfg, f, indent=2)
