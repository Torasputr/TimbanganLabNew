import sqlite3
from pathlib import Path
import json

DB_PATH = Path(__file__).parent / "data" / "database.db"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    cur = conn.cursor()

    # Master produk
    cur.execute("""
        CREATE TABLE IF NOT EXISTS produk(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nama TEXT NOT NULL
        )
    """)

    # Master bahan
    cur.execute("""
        CREATE TABLE IF NOT EXISTS bahan(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nama TEXT NOT NULL
        )
    """)

    # Header penimbangan
    cur.execute("""
        CREATE TABLE IF NOT EXISTS penimbangan(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            produk_id INTEGER NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (produk_id) REFERENCES produk(id)
        )
    """)

    # Detail penimbangan
    cur.execute("""
        CREATE TABLE IF NOT EXISTS penimbangan_detail(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            penimbangan_id INTEGER NOT NULL,
            bahan_id INTEGER NOT NULL,
            target REAL NOT NULL,
            aktual REAL NOT NULL,
            FOREIGN KEY (penimbangan_id) REFERENCES penimbangan(id),
            FOREIGN KEY (bahan_id) REFERENCES bahan(id)
        )
    """)

    conn.commit()
    conn.close()


# ===== Master Data Produk =====
def insert_produk(nama):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("INSERT INTO produk (nama) VALUES (?)", (nama,))
    conn.commit()
    conn.close()


def get_all_produk():
    conn = get_connection()
    cur = conn.cursor()
    # Urutkan dari paling lama ke paling baru
    cur.execute("SELECT * FROM produk ORDER BY id ASC")
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    return rows


def delete_produk(pid):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("DELETE FROM produk WHERE id=?", (pid,))
    conn.commit()
    conn.close()


# ===== Master Data Bahan =====
def insert_bahan(nama):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("INSERT INTO bahan (nama) VALUES (?)", (nama,))
    conn.commit()
    conn.close()


def get_all_bahan():
    conn = get_connection()
    cur = conn.cursor()
    # Urutkan dari paling lama ke paling baru
    cur.execute("SELECT * FROM bahan ORDER BY id ASC")
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    return rows


def delete_bahan(bid):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("DELETE FROM bahan WHERE id=?", (bid,))
    conn.commit()
    conn.close()


# ===== Penimbangan =====
def insert_penimbangan(produk_id, details):
    """
    details = list of dict: [{bahan_id, target, aktual}, ...]
    """
    conn = get_connection()
    cur = conn.cursor()

    # Insert header
    cur.execute("INSERT INTO penimbangan (produk_id) VALUES (?)", (produk_id,))
    penimbangan_id = cur.lastrowid

    # Insert detail
    for d in details:
        cur.execute("""
            INSERT INTO penimbangan_detail (penimbangan_id, bahan_id, target, aktual)
            VALUES (?, ?, ?, ?)
        """, (penimbangan_id, d["bahan_id"], d["target"], d["aktual"]))

    conn.commit()
    conn.close()
    return penimbangan_id


def get_penimbangan_full():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("""
        SELECT p.id as penimbangan_id,
               datetime(p.timestamp, 'localtime') as timestamp,
               pr.nama as produk,
               b.nama as bahan,
               d.target,
               d.aktual
        FROM penimbangan p
        JOIN produk pr ON pr.id = p.produk_id
        JOIN penimbangan_detail d ON d.penimbangan_id = p.id
        JOIN bahan b ON b.id = d.bahan_id
        ORDER BY p.id DESC, d.id
    """)
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    
    return rows

def get_penimbangan_headers():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("""
        SELECT p.id as penimbangan_id,
               datetime(p.timestamp, 'localtime') as timestamp,
               pr.nama as produk,
               SUM(d.target) as total_target,
               SUM(d.aktual) as total_aktual
        FROM penimbangan p
        JOIN produk pr ON pr.id = p.produk_id
        JOIN penimbangan_detail d ON d.penimbangan_id = p.id
        GROUP BY p.id
        ORDER BY p.id DESC
    """)
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    return rows

def get_penimbangan_detail(penimbangan_id):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("""
        SELECT b.nama as bahan, d.target, d.aktual
        FROM penimbangan_detail d
        JOIN bahan b ON b.id = d.bahan_id
        WHERE d.penimbangan_id = ?
        ORDER BY d.id
    """, (penimbangan_id,))
    rows = [dict(row) for row in cur.fetchall()]
    conn.close()
    return rows

