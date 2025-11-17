document.addEventListener("DOMContentLoaded", async () => {
  const API_URL = "http://localhost:5000";
  const data = JSON.parse(localStorage.getItem("penimbangan-data") || "{}");
  const formulaTitle = document.getElementById("formula-title");
  const stepsList = document.getElementById("steps-list");
  const stepIndicator = document.getElementById("step-indicator");
  const tplStep = document.getElementById("tpl-step-item");

  const targetLabel = document.getElementById("target-label");
  const liveWeight = document.getElementById("live-weight");
  const liveStatus = document.getElementById("live-status");
  const progressBar = document.getElementById("progress-bar");
  const progressPct = document.getElementById("progress-pct");
  const liveDiff = document.getElementById("live-diff");
  const notif = document.getElementById("notif-reset");

  let stableTimer = null;
  let currentStep = 0;
  let currentTarget = 0;
  let waitingZero = false;
  let currentValue = 0;

  // Manual console elements
  const manualConsole = document.getElementById("manual-console");
  const manualInput = document.getElementById("manual-value");
  const manualSetBtn = document.getElementById("manual-set");
  const manualZeroBtn = document.getElementById("manual-zero");
  let isManualMode = false;

  // ===== INIT FORMULA =====
  if (!data.produk) {
    formulaTitle.textContent = "⚠ Tidak ada data penimbangan";
    return;
  }

  formulaTitle.textContent = data.produk;
  stepsList.innerHTML = "";

  data.bahan.forEach((bahan, idx) => {
    const step = tplStep.content.cloneNode(true);
    const wrapper = step.firstElementChild;
    wrapper.classList.add("step-item", "belum");

    wrapper.querySelector("[data-step-subtitle]").textContent = `Bahan ${
      idx + 1
    }`;
    wrapper.querySelector("[data-step-name]").textContent = bahan.nama;
    wrapper.querySelector(
      "[data-step-target]"
    ).textContent = `${bahan.target.toFixed(4)} mg`;
    wrapper.querySelector("[data-step-status]").textContent = "Belum Ditimbang";

    stepsList.appendChild(step);
  });

  stepIndicator.textContent = `0/${data.bahan.length}`;
  const stepItems = stepsList.querySelectorAll("[data-step-status]");

  currentTarget = data.bahan[0]?.target || 0;
  if (currentTarget) {
    targetLabel.textContent = `Target: ${currentTarget.toFixed(4)} mg`;
    setStepStatus(currentStep, "sedang");
  }

  // ===== UTIL =====
  async function loadSettings() {
    try {
      const res = await fetch(`${API_URL}/get-settings`);
      const cfg = await res.json();
      TOLERANSI = cfg.toleransi ?? 0.5;
      STABLE_TIME = cfg.stable_time ?? 3000;
      isManualMode = (cfg.mode || "serial").toLowerCase() === "manual";
      if (manualConsole) {
        if (isManualMode) manualConsole.classList.remove("d-none");
        else manualConsole.classList.add("d-none");
      }
      console.log("⚙️ Settings terload:", TOLERANSI, STABLE_TIME);
    } catch (err) {
      console.warn("Gagal load settings, pakai default:", err);
    }
  }

  function setStepStatus(stepIdx, status) {
    const el = stepItems[stepIdx];
    const wrapper = el.closest(".step-item");
    if (!el || !wrapper) return;

    wrapper.classList.remove("belum", "sedang", "selesai");

    switch (status) {
      case "belum":
        el.textContent = "Belum Ditimbang";
        el.className = "badge bg-warning";
        wrapper.classList.add("belum");
        wrapper.style.backgroundColor = "#fff3cd"; // kuning
        break;
      case "sedang":
        el.textContent = "Sedang Ditimbang";
        el.className = "badge bg-primary";
        wrapper.classList.add("sedang");
        wrapper.style.backgroundColor = "#cfe2ff"; // biru
        break;
      case "selesai":
        el.textContent = "✅ Sesuai";
        el.className = "badge bg-success";
        wrapper.classList.add("selesai");
        wrapper.style.backgroundColor = "#d1e7dd"; // hijau
        break;
    }
  }

  function showResetNotif() {
    notif.textContent =
      "🔄 Kosongkan timbangan untuk lanjut ke bahan berikutnya!";
    notif.classList.remove("d-none");
  }
  function hideResetNotif() {
    notif.textContent = "";
    notif.classList.add("d-none");
  }

  function nextStep() {
    if (currentStep + 1 >= data.bahan.length) {
      stepIndicator.textContent = `${data.bahan.length}/${data.bahan.length}`;
      liveStatus.textContent = "🎉 Semua bahan sudah ditimbang";

      // === Kirim hasil ke backend ===
      fetch(`${API_URL}/penimbangan`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produk_id: data.produk_id, // simpan id produk waktu awal
          details: data.bahan.map((b) => ({
            bahan_id: b.id, // id bahan dari DB
            target: b.target, // target yang seharusnya
            aktual: b.aktual || 0, // hasil timbang yang dicatat di updateUI
          })),
        }),
      })
        .then((res) => res.json())
        .then((msg) => {
          console.log("✅ Data penimbangan tersimpan:", msg);
          showNotification("🎉 Penimbangan selesai & tersimpan di database!");
          const pid = msg && msg.penimbangan_id ? msg.penimbangan_id : null;
          // Tambah flag auto=1 agar halaman struk tahu kapan harus auto-print
          window.location.href = pid ? `./struk.html?id=${pid}&auto=1` : "./struk.html?auto=1";
        })
        .catch((err) => console.error("❌ Gagal simpan penimbangan:", err));

      return;
    }

    currentStep++;
    currentTarget = data.bahan[currentStep].target;
    targetLabel.textContent = `Target: ${currentTarget.toFixed(4)} mg`;

    setStepStatus(currentStep, "sedang");
    stepIndicator.textContent = `${currentStep}/${data.bahan.length}`;
  }

  let activeModal = null;

  // ===== MODAL NOTIFIKASI =====
  function showNotification(message) {
    const modalEl = document.createElement("div");
    modalEl.className = "modal fade";
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header bg-success text-white">
            <h5 class="modal-title">Notifikasi</h5>
            <!-- Tombol silang dihapus, biar ga bisa ditutup manual -->
          </div>
          <div class="modal-body">
            <p>${message}</p>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);

    // Modal tidak bisa ditutup manual
    const modal = new bootstrap.Modal(modalEl, {
      backdrop: "static",
      keyboard: false,
    });
    modal.show();

    activeModal = modal;

    modalEl.addEventListener("hidden.bs.modal", () => {
      modalEl.remove();
      if (activeModal === modal) activeModal = null;
    });
  }

  // ===== SCALE CONNECT =====
  async function connectScale() {
    try {
      await fetch(`${API_URL}/connect-scale`);
      pollWeight();
    } catch (err) {
      console.error("Gagal connect timbangan:", err);
      liveStatus.textContent = "❌ Gagal hubungkan timbangan";
    }
  }

  // ===== POLLING =====
  async function pollWeight() {
    try {
      const res = await fetch(`${API_URL}/read-scale`);
      const json = await res.json();
      const value = parseFloat(json.value || 0);
      updateUI(value);
    } catch (err) {
      console.warn("Gagal baca timbangan:", err);
    }
    setTimeout(pollWeight, 500);
  }

  // ===== UPDATE UI =====
  function updateUI(value) {
    currentValue = value || 0;
    liveWeight.textContent = `${value.toFixed(4)} mg`;

    if (!currentTarget) return;

    const diff = value - currentTarget;
    liveDiff.textContent = `Selisih: ${diff.toFixed(4)} mg`;

    const pct = Math.min(100, Math.max(0, (value / currentTarget) * 100));
    progressBar.style.width = `${pct}%`;
    progressPct.textContent = `${pct.toFixed(0)}%`;

    if (waitingZero) {
      if (Math.abs(value) <= TOLERANSI) {
        hideResetNotif();
        waitingZero = false;

        // Tutup modal aktif saat sudah nol
        if (activeModal) {
          activeModal.hide();
        }

        nextStep();
      }
      return;
    }

    if (Math.abs(diff) <= TOLERANSI) {
      liveStatus.textContent = "✅ Stabil & sesuai target";

      if (!stableTimer) {
        stableTimer = setTimeout(() => {
          setStepStatus(currentStep, "selesai");

          // simpan aktual ke data.bahan
          data.bahan[currentStep].aktual = value;

          showNotification(
            `Bahan ${
              currentStep + 1
            } sudah sesuai! Silahkan Kosongkan Timbangan`
          );

          // Setelah sesuai target, wajib kosongkan timbangan dahulu.
          // Di manual mode: jangan auto-zero & jangan auto-lanjut.
          // User bisa tutup modal (mis. Enter), tapi tetap menunggu nilai 0.
          waitingZero = true;
          showResetNotif();

          stableTimer = null;
        }, STABLE_TIME);
      }
    } else {
      if (stableTimer) {
        clearTimeout(stableTimer);
        stableTimer = null;
      }
      liveStatus.textContent = "Menunggu beban stabil...";
    }
  }

  // Auto connect
  await loadSettings();
  connectScale();
  
  // ===== Keyboard shortcut (Manual mode) =====
  // Enter: hanya tutup modal "Kosongkan Timbangan" (tanpa zero & tanpa next)
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && isManualMode && activeModal) {
      e.preventDefault();
      // Tutup modal saja; tetap menunggu pembacaan 0 untuk lanjut step
      try { activeModal.hide(); } catch (_) {}
    }
  });

  // ===== Manual/Console handlers =====
  async function pushManual(val) {
    if (!isManualMode) return;
    try {
      await fetch(`${API_URL}/set-weight`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value: val }),
      });
    } catch (e) {
      console.warn("Gagal set manual weight:", e);
    }
  }

  if (manualSetBtn) {
    manualSetBtn.addEventListener("click", () => {
      const v = parseFloat(manualInput?.value || "0");
      if (!isNaN(v)) pushManual(v);
    });
  }
  if (manualZeroBtn) {
    manualZeroBtn.addEventListener("click", () => pushManual(0));
  }
  if (manualConsole) {
    manualConsole.querySelectorAll("button[data-delta]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const delta = parseFloat(btn.getAttribute("data-delta") || "0");
        const next = (currentValue || 0) + (isNaN(delta) ? 0 : delta);
        pushManual(next);
      });
    });
  }
});
