document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "http://localhost:5000"; // backend Flask

  // --- Produk ---
  const productList = document.getElementById("product-list");
  const selectedProdukLabel = document.getElementById("selected-produk-label");

  // --- Bahan ---
  const bahanList = document.getElementById("bahan-list");
  const bahanSelectedCount = document.getElementById("bahan-selected-count");
  const btnSelectAll = document.getElementById("btn-bahan-select-all");
  const btnClear = document.getElementById("btn-bahan-clear");

  // --- Input Beban ---
  const weighBoxes = document.getElementById("weigh-boxes");
  const weighTotalMg = document.getElementById("weigh-total-mg");

  // --- Preview Card ---
  const summary = document.getElementById("weigh-summary");

  // ================== Produk ==================
  function loadProduk() {
    fetch(`${API_URL}/produk`)
      .then((res) => res.json())
      .then((data) => {
        productList.innerHTML = "";

        if (data.length === 0) {
          productList.innerHTML =
            '<li class="list-group-item text-muted">Belum ada produk</li>';
          return;
        }

        data.forEach((item) => {
          const li = document.createElement("li");
          li.className =
            "list-group-item list-group-item-action d-flex justify-content-between align-items-center";
          li.style.cursor = "pointer";
          li.textContent = item.nama;
          li.dataset.id = item.id;

          li.addEventListener("click", () => {
            [...productList.children].forEach((el) =>
              el.classList.remove("active")
            );
            li.classList.add("active");
            selectedProdukLabel.textContent = item.nama;
            selectedProdukLabel.dataset.id = item.id;
          });

          productList.appendChild(li);
        });
      })
      .catch((err) => {
        console.error("❌ Gagal load produk:", err);
        productList.innerHTML =
          '<li class="list-group-item text-danger">Gagal memuat produk</li>';
      });
  }

  // ================== Input Beban ==================
  function updateTotal() {
    let total = 0;
    weighBoxes.querySelectorAll("input").forEach((input) => {
      total += parseFloat(input.value) || 0;
    });
    weighTotalMg.textContent = total.toFixed(3);

    // update % per bahan
    weighBoxes.querySelectorAll(".weigh-row").forEach((row) => {
      const input = row.querySelector("input");
      const percentEl = row.querySelector(".percent");
      const val = parseFloat(input.value) || 0;
      const pct = total > 0 ? (val / total) * 100 : 0;
      percentEl.textContent = pct.toFixed(1) + " %";
    });

    // update preview
    renderFormulaCard();
  }

  function addWeighBox(id, nama) {
    if (weighBoxes.querySelector(`[data-bahan-id="${id}"]`)) return;

    const div = document.createElement("div");
    div.className = "input-group weigh-row";
    div.dataset.bahanId = id;

    div.innerHTML = `
      <span class="input-group-text w-50">${nama}</span>
      <input type="number" step="0.001" min="0" class="form-control text-end" placeholder="0.000" />
      <span class="input-group-text">mg</span>
      <span class="input-group-text percent">0.0 %</span>
    `;

    const input = div.querySelector("input");
    input.addEventListener("input", updateTotal);

    weighBoxes.appendChild(div);
  }

  function removeWeighBox(id) {
    const el = weighBoxes.querySelector(`[data-bahan-id="${id}"]`);
    if (el) el.remove();
    updateTotal();
    if (weighBoxes.children.length === 0) {
      weighBoxes.innerHTML =
        '<div class="text-muted">Pilih Bahan di panel "Daftar Bahan" Untuk Memulai</div>';
    }
  }

  // ================== Bahan ==================
  function updateBahanCount() {
    const selected = bahanList.querySelectorAll("li.active").length;
    bahanSelectedCount.textContent = selected;
  }

  function loadBahan() {
    fetch(`${API_URL}/bahan`)
      .then((res) => res.json())
      .then((data) => {
        bahanList.innerHTML = "";
        if (data.length === 0) {
          bahanList.innerHTML =
            '<li class="list-group-item text-muted">Belum ada bahan</li>';
          return;
        }
        data.forEach((item) => {
          const li = document.createElement("li");
          li.className =
            "list-group-item list-group-item-action d-flex justify-content-between align-items-center";
          li.style.cursor = "pointer";
          li.textContent = item.nama;
          li.dataset.id = item.id;

          li.addEventListener("click", () => {
            li.classList.toggle("active");
            if (li.classList.contains("active")) {
              addWeighBox(item.id, item.nama);
            } else {
              removeWeighBox(item.id);
            }
            updateBahanCount();
          });

          bahanList.appendChild(li);
        });
      });
  }

  btnSelectAll.addEventListener("click", () => {
    bahanList.querySelectorAll("li").forEach((li) => {
      if (
        !li.classList.contains("active") &&
        !li.classList.contains("text-muted")
      ) {
        li.classList.add("active");
        addWeighBox(li.dataset.id, li.textContent);
      }
    });
    updateBahanCount();
  });

  btnClear.addEventListener("click", () => {
    bahanList.querySelectorAll("li.active").forEach((li) => {
      li.classList.remove("active");
      removeWeighBox(li.dataset.id);
    });
    updateBahanCount();
  });

  // ================== Preview Formula ==================
  function renderFormulaCard() {
    summary.innerHTML = "";
    const total = parseFloat(weighTotalMg.textContent) || 0;
    if (total === 0) {
      summary.innerHTML =
        '<div class="text-muted text-center">Belum ada input beban</div>';
      return;
    }

    const tplCard = document.getElementById("tpl-formula-card");
    const tplLine = document.getElementById("tpl-ingredient-line");

    const card = tplCard.content.cloneNode(true);
    const selectedProduk = selectedProdukLabel.textContent || "-";
    card.querySelector("[data-title]").textContent = selectedProduk;

    const list = card.querySelector("[data-ingredients]");

    const bahanData = []; // kumpulin data bahan

    document.querySelectorAll("#weigh-boxes .weigh-row").forEach((row) => {
      const nama = row.querySelector(".input-group-text").textContent;
      const val = parseFloat(row.querySelector("input").value) || 0;
      const pct = total > 0 ? (val / total) * 100 : 0;

      const li = tplLine.content.cloneNode(true);
      li.querySelector("[data-name]").textContent = nama;
      li.querySelector("[data-right]").textContent = `${val.toFixed(
        3
      )} mg  ${pct.toFixed(1)}%`;
      list.appendChild(li);

      const bahanId = row.dataset.bahanId;
      bahanData.push({
        id: parseInt(bahanId),
        nama,
        target: val,
        percent: pct,
      });
    });

    // Tambahin event ke tombol Timbang
    const btnTimbang = card.querySelector("[data-action='timbang']");
    btnTimbang.addEventListener("click", () => {
      const payload = {
        produk_id: parseInt(selectedProdukLabel.dataset.id), // ✅ simpan produk_id
        produk: selectedProduk,
        total,
        bahan: bahanData, // bahanData sudah ada {id, nama, target, percent}
      };
      localStorage.setItem("penimbangan-data", JSON.stringify(payload));
      // Redirect
      window.location.href = "../home/penimbangan.html";
    });

    summary.appendChild(card);
  }

  // ================== Init ==================
  loadProduk();
  loadBahan();
});
