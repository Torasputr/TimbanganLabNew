document.addEventListener("DOMContentLoaded", async () => {
  const API_URL = "http://localhost:5000";

  const metaEl = document.getElementById("meta");
  const itemsEl = document.getElementById("items");
  const tTargetEl = document.getElementById("tTarget");
  const tAktualEl = document.getElementById("tAktual");
  const tDiffEl = document.getElementById("tDiff");
  const btnPrint = document.getElementById("btnPrint");
  const actionsEl = document.querySelector('.actions');
  const cbFlip180 = document.getElementById('cbFlip180');
  const TARGET_PRINTER = 'LP201 Printer';

  function hideActions() {
    if (actionsEl) actionsEl.style.display = 'none';
  }
  function showActions() {
    if (actionsEl) actionsEl.style.display = '';
  }

  function fmt(num, d = 4) {
    const n = parseFloat(num || 0);
    return n.toFixed(d);
  }

  function formatDate(ts) {
    try {
      // ts is SQLite CURRENT_TIMESTAMP (UTC) or local, treat as local for simplicity
      const date = new Date(ts.replace(" ", "T"));
      const pad = (x) => String(x).padStart(2, "0");
      return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ` +
             `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    } catch (_) {
      return ts;
    }
  }

  function getQueryId() {
    const u = new URL(window.location.href);
    const pid = u.searchParams.get("id");
    return pid ? parseInt(pid) : null;
  }
  function shouldAutoPrint() {
    try {
      const u = new URL(window.location.href);
      return (u.searchParams.get('auto') || '') === '1';
    } catch (_) { return false; }
  }

  async function loadLatestHeader() {
    const specificId = getQueryId();
    if (specificId) {
      // If a specific id is provided, we still need header data; fetch headers and pick it
      const res = await fetch(`${API_URL}/penimbangan/headers`);
      const rows = await res.json();
      const found = rows.find((r) => r.penimbangan_id === specificId);
      return found || null;
    }
    const res = await fetch(`${API_URL}/penimbangan/headers`);
    const rows = await res.json();
    return rows && rows.length ? rows[0] : null;
  }

  async function loadDetail(penimbanganId) {
    const res = await fetch(`${API_URL}/penimbangan/${penimbanganId}/detail`);
    return await res.json();
  }

  function renderEmpty() {
    metaEl.textContent = "Belum ada data penimbangan.";
    itemsEl.innerHTML = "";
    tTargetEl.textContent = `${fmt(0)} mg`;
    tAktualEl.textContent = `${fmt(0)} mg`;
    tDiffEl.textContent = `${fmt(0)} mg`;
    if (btnPrint) btnPrint.disabled = true;
  }

  function loadFlipSetting() {
    try {
      const v = localStorage.getItem('struk-flip180');
      const on = v === '1';
      if (cbFlip180) cbFlip180.checked = on;
      document.body.setAttribute('data-rotate-180', on ? '1' : '0');
    } catch (_) {}
  }

  function saveFlipSetting(on) {
    try {
      localStorage.setItem('struk-flip180', on ? '1' : '0');
    } catch (_) {}
  }

  let autoPrinted = false;
  try {
    const header = await loadLatestHeader();
    if (!header) {
      renderEmpty();
      return;
    }

    // Header/meta
    const produk = header.produk || "-";
    const ts = formatDate(header.timestamp || "");
    metaEl.textContent = `${produk} — ${ts} — #${header.penimbangan_id}`;

    // Totals
    const totalTarget = parseFloat(header.total_target || 0);
    const totalAktual = parseFloat(header.total_aktual || 0);
    tTargetEl.textContent = `${fmt(totalTarget)} mg`;
    tAktualEl.textContent = `${fmt(totalAktual)} mg`;
    tDiffEl.textContent = `${fmt(totalAktual - totalTarget)} mg`;

    // Items
    const detail = await loadDetail(header.penimbangan_id);
    itemsEl.innerHTML = "";
    detail.forEach((row) => {
      const line = document.createElement("div");
      line.className = "line";
      const name = document.createElement("span");
      name.textContent = row.bahan;
      const val = document.createElement("span");
      val.textContent = `${fmt(row.aktual)} mg`;
      line.appendChild(name);
      line.appendChild(val);
      itemsEl.appendChild(line);

      // small subline for target
      const sub = document.createElement("div");
      sub.className = "meta";
      sub.textContent = `Target: ${fmt(row.target)} mg`;
      itemsEl.appendChild(sub);
    });

    // Print handler
    // Ensure actions are hidden during print on all engines
    window.addEventListener('beforeprint', hideActions);
    window.addEventListener('afterprint', showActions);
    if (btnPrint) btnPrint.addEventListener("click", async () => {
      // Prefer Electron silent print to default printer
      if (window.printAPI && typeof window.printAPI.silent === 'function') {
        const res = await window.printAPI.silent({ deviceName: TARGET_PRINTER });
        if (!res || !res.ok) {
          console.warn('Silent print failed:', res);
          // Fallback to dialog-based print if silent failed
          window.print();
        }
      } else {
        window.print();
      }
    });

    // Auto print silently to default printer after render (if available)
    // Delay slightly to ensure layout/CSS fully applied
    if (!autoPrinted && shouldAutoPrint() && window.printAPI && typeof window.printAPI.silent === 'function') {
      setTimeout(async () => {
        try {
          const res = await window.printAPI.silent({ deviceName: TARGET_PRINTER });
          autoPrinted = true;
          if (!res || !res.ok) {
            // Optionally, show UI message or fallback
            console.warn('Silent print failed:', res);
          }
        } catch (e) {
          console.warn('Silent print error:', e);
        }
      }, 500);
    }


    // Flip 180 handling
    loadFlipSetting();
    if (cbFlip180) {
      cbFlip180.addEventListener('change', () => {
        const on = !!cbFlip180.checked;
        document.body.setAttribute('data-rotate-180', on ? '1' : '0');
        saveFlipSetting(on);
      });
    }
  } catch (err) {
    console.error("Gagal memuat struk:", err);
    renderEmpty();
  }
});
