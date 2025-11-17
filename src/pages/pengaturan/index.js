document.addEventListener("DOMContentLoaded", () => {
  const modeSelect = document.getElementById("mode-select");
  const panelSerial = document.getElementById("panel-serial");
  const panelBluetooth = document.getElementById("panel-bluetooth");

  const serialInput = document.getElementById("serial-port");
  const btName = document.getElementById("bt-name");
  const btAddr = document.getElementById("bt-addr");

  const tolInput = document.getElementById("tol-input");
  const stableInput = document.getElementById("stable-input");

  const btnSave = document.getElementById("btn-save");
  const btnReset = document.getElementById("btn-reset");

  const API_URL = "http://localhost:5000"; // backend Flask

  // === Switch Panel Serial / Bluetooth ===
  modeSelect.addEventListener("change", () => {
    if (modeSelect.value === "serial") {
      panelSerial.classList.remove("d-none");
      panelBluetooth.classList.add("d-none");
    } else if (modeSelect.value === "bluetooth") {
      panelSerial.classList.add("d-none");
      panelBluetooth.classList.remove("d-none");
    } else {
      // manual/console mode: hide both panels
      panelSerial.classList.add("d-none");
      panelBluetooth.classList.add("d-none");
    }
  });

  function showNotif(message, redirect = false) {
    document.getElementById("notifMessage").textContent = message;

    const notifModal = new bootstrap.Modal(
      document.getElementById("notifModal")
    );
    notifModal.show();

    const okBtn = document.getElementById("notifOkBtn");
    okBtn.onclick = () => {
      notifModal.hide();
      if (redirect) {
        window.location.href = "../home/index.html";
      }
    };
  }

  // === Fetch daftar serial port ===
  async function loadSerialPorts() {
    try {
      serialInput.innerHTML = `<option>Memuat daftar port...</option>`;
      const res = await fetch(`${API_URL}/scan-serial`);
      const ports = await res.json();

      if (!ports || ports.length === 0) {
        serialInput.innerHTML = `<option value="">Tidak ada port terdeteksi</option>`;
        return;
      }

      serialInput.innerHTML = "";
      ports.forEach((p) => {
        const opt = document.createElement("option");
        opt.value = p.device || p; // tergantung backend return
        opt.textContent = p.description
          ? `${p.device} - ${p.description}`
          : p.device || p;
        serialInput.appendChild(opt);
      });
    } catch (err) {
      console.error("Gagal memuat port:", err);
      serialInput.innerHTML = `<option value="">❌ Gagal scan port</option>`;
    }
  }

  // === Save Settings ke backend ===
  btnSave.addEventListener("click", async () => {
    const config = {
      mode: modeSelect.value,
      serial: {
        port: serialInput.value.trim(),
      },
      bluetooth: {
        name: btName.value.trim(),
        addr: btAddr.value.trim(),
      },
      toleransi: parseFloat(tolInput.value) || 0.5,
      stable_time: parseInt(stableInput.value) || 3000,
    };

    try {
      const res = await fetch(`${API_URL}/save-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.status === "ok") {
        showNotif("✅ Pengaturan berhasil disimpan!", true);
      } else {
        showNotif("❌ Gagal menyimpan pengaturan.");
      }
    } catch (err) {
      console.error("Error:", err);
      showNotif("❌ Terjadi error saat menyimpan pengaturan.");
    }
  });

  // === Reset Settings ===
  btnReset.addEventListener("click", async () => {
    try {
      await fetch(`${API_URL}/save-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "serial",
          serial: { port: "" },
          bluetooth: { name: "", addr: "" },
        }),
      });

      serialInput.value = "";
      btName.value = "";
      btAddr.value = "";
      modeSelect.value = "serial";
      panelSerial.classList.remove("d-none");
      panelBluetooth.classList.add("d-none");

      showNotif("✅ Pengaturan dikembalikan ke default.");
    } catch (err) {
      console.error("Error reset:", err);
      showNotif("❌ Gagal reset pengaturan.");
    }
  });

  // === Load Saved Settings dari backend ===
  async function loadSavedSettings() {
    try {
      const res = await fetch(`${API_URL}/get-settings`);
      const config = await res.json();

      modeSelect.value = config.mode || "serial";
      serialInput.value = config.serial?.port || "";
      btName.value = config.bluetooth?.name || "";
      btAddr.value = config.bluetooth?.addr || "";
      tolInput.value = config.toleransi ?? 0.5;
      stableInput.value = config.stable_time ?? 3000;

      if (config.mode === "bluetooth") {
        panelSerial.classList.add("d-none");
        panelBluetooth.classList.remove("d-none");
      } else if (config.mode === "serial") {
        panelSerial.classList.remove("d-none");
        panelBluetooth.classList.add("d-none");
      } else {
        // manual/console or unknown: hide both
        panelSerial.classList.add("d-none");
        panelBluetooth.classList.add("d-none");
      }
    } catch (err) {
      console.warn("Belum ada settings tersimpan:", err);
    }
  }

  // === Init saat masuk page ===
  loadSerialPorts();
  loadSavedSettings();
});
