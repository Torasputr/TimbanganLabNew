from flask import Flask, jsonify, request, Response
from flask_cors import CORS
import db
from serial_link import connect_scale, read_scale, scan_serial_ports
from config import load_config, save_config
import json
import time

app = Flask(__name__)
CORS(app)

db.init_db()

# Manual weight storage for non-serial mode
manual_weight = 0.0

# ===== Produk =====
@app.route("/produk", methods=["GET"])
def get_produk():
    return jsonify(db.get_all_produk())

@app.route("/produk", methods=["POST"])
def add_produk():
    data = request.get_json()
    nama = data.get("nama")
    if not nama:
        return jsonify({"error": "nama produk wajib"}), 400
    db.insert_produk(nama)
    return jsonify({"message": "Produk ditambahkan"}), 201

@app.route("/produk/<int:pid>", methods=["DELETE"])
def delete_produk(pid):
    db.delete_produk(pid)
    return jsonify({"message": "Produk dihapus"})


# ===== Bahan =====
@app.route("/bahan", methods=["GET"])
def get_bahan():
    return jsonify(db.get_all_bahan())

@app.route("/bahan", methods=["POST"])
def add_bahan():
    data = request.get_json()
    nama = data.get("nama")
    if not nama:
        return jsonify({"error": "nama bahan wajib"}), 400
    db.insert_bahan(nama)
    return jsonify({"message": "Bahan ditambahkan"}), 201

@app.route("/bahan/<int:bid>", methods=["DELETE"])
def delete_bahan(bid):
    db.delete_bahan(bid)
    return jsonify({"message": "Bahan dihapus"})


# ===== Penimbangan =====
@app.route("/penimbangan", methods=["POST"])
def save_penimbangan():
    data = request.get_json()
    print("DEBUG POST /penimbangan:", data)
    produk_id = data.get("produk_id")
    print("DEBUG POST /penimbangan:", produk_id)
    details = data.get("details")
    print("DEBUG POST /penimbangan:", details)

    if not produk_id or not details:
        return jsonify({"error": "produk_id dan details wajib"}), 400

    pid = db.insert_penimbangan(produk_id, details)
    return jsonify({"message": "Penimbangan disimpan", "penimbangan_id": pid}), 201

@app.route("/penimbangan", methods=["GET"])
def get_penimbangan():
    return jsonify(db.get_penimbangan_full())


# ===== Scale =====
@app.route("/scan-serial")
def scan_serial():
    return jsonify(scan_serial_ports())

@app.route("/save-settings", methods=["POST"])
def save_settings_endpoint():
    data = request.json
    save_config(data)
    # If switching to manual mode, reset weight immediately
    try:
        mode = (data.get("mode") or "").lower()
    except Exception:
        mode = ""
    if mode == "manual":
        global manual_weight
        manual_weight = 0.0
    return jsonify({"status": "ok", "message": "Settings berhasil disimpan", "data": data})

@app.route("/get-settings", methods=["GET"])
def get_settings_endpoint():
    data = load_config()
    return jsonify(data)

@app.route("/connect-scale")
def connect():
    cfg = load_config()
    mode = (cfg.get("mode") or "serial").lower()
    if mode == "serial":
        ok, msg = connect_scale()
        return jsonify({"success": ok, "message": msg})
    else:
        # Ensure manual weight is zeroed when connecting in manual mode
        global manual_weight
        manual_weight = 0.0
        return jsonify({"success": True, "message": "Manual mode: no serial connection required (weight reset to 0)"})

@app.route("/read-scale")
def read():
    cfg = load_config()
    mode = (cfg.get("mode") or "serial").lower()
    if mode == "serial":
        value = read_scale()
    else:
        value = manual_weight
    print(value)
    return jsonify({"value": value})

@app.route("/set-weight", methods=["POST"])
def set_weight():
    """Set current weight when in manual/console mode.
    Body: {"value": number}
    """
    cfg = load_config()
    mode = (cfg.get("mode") or "serial").lower()
    if mode == "serial":
        return jsonify({"error": "Not allowed in serial mode"}), 400

    data = request.get_json(silent=True) or {}
    if "value" not in data:
        return jsonify({"error": "Missing 'value'"}), 400
    try:
        val = float(data["value"]) if data["value"] is not None else 0.0
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid 'value'"}), 400

    global manual_weight
    manual_weight = val
    return jsonify({"status": "ok", "value": manual_weight})

@app.route("/penimbangan/headers", methods=["GET"])
def get_penimbangan_headers():
    return jsonify(db.get_penimbangan_headers())

@app.route("/penimbangan/<int:pid>/detail", methods=["GET"])
def get_penimbangan_detail(pid):
    return jsonify(db.get_penimbangan_detail(pid))


if __name__ == "__main__":
    import os
    # Avoid Flask reloader spawning extra processes in production
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(port=5000, debug=debug)
