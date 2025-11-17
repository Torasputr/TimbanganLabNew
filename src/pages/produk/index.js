document.addEventListener("DOMContentLoaded", () => {
  const produkForm = document.getElementById("produk-form");
  const produkInput = document.getElementById("nama-produk");
  const produkList = document.getElementById("produk-list");

  const bahanForm = document.getElementById("bahan-form");
  const bahanInput = document.getElementById("nama-bahan");
  const bahanList = document.getElementById("bahan-list");

  const API_URL = "http://localhost:5000";

  // Modal konfirmasi
  const deleteModal = new bootstrap.Modal(
    document.getElementById("deleteModal")
  );
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  let deleteTarget = { type: null, id: null };

  function loadProduk() {
    fetch(`${API_URL}/produk`)
      .then((res) => res.json())
      .then((data) => {
        produkList.innerHTML = "";
        data.forEach((item, i) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${item.nama}</td>
            <td>
              <button class="btn btn-sm btn-outline-danger" data-id="${
                item.id
              }" data-type="produk">
                Hapus
              </button>
            </td>
          `;
          produkList.appendChild(tr);
        });
      });
  }

  function loadBahan() {
    fetch(`${API_URL}/bahan`)
      .then((res) => res.json())
      .then((data) => {
        bahanList.innerHTML = "";
        data.forEach((item, i) => {
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td>${i + 1}</td>
            <td>${item.nama}</td>
            <td>
              <button class="btn btn-sm btn-outline-danger" data-id="${
                item.id
              }" data-type="bahan">
                Hapus
              </button>
            </td>
          `;
          bahanList.appendChild(tr);
        });
      });
  }

  // Submit Produk
  produkForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nama = produkInput.value.trim();
    if (!nama) return;
    fetch(`${API_URL}/produk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama }),
    }).then(() => {
      produkInput.value = "";
      loadProduk();
    });
  });

  // Submit Bahan
  bahanForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nama = bahanInput.value.trim();
    if (!nama) return;
    fetch(`${API_URL}/bahan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nama }),
    }).then(() => {
      bahanInput.value = "";
      loadBahan();
    });
  });

  // Event listener tombol hapus (produk & bahan)
  document.body.addEventListener("click", (e) => {
    if (e.target.matches("button[data-id]")) {
      deleteTarget.id = e.target.dataset.id;
      deleteTarget.type = e.target.dataset.type;
      deleteModal.show();
    }
  });

  // Konfirmasi hapus
  confirmDeleteBtn.addEventListener("click", () => {
    if (!deleteTarget.id || !deleteTarget.type) return;
    fetch(`${API_URL}/${deleteTarget.type}/${deleteTarget.id}`, {
      method: "DELETE",
    }).then(() => {
      if (deleteTarget.type === "produk") loadProduk();
      if (deleteTarget.type === "bahan") loadBahan();
      deleteModal.hide();
    });
  });

  // Initial load
  loadProduk();
  loadBahan();
});
