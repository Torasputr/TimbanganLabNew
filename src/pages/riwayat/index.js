document.addEventListener("DOMContentLoaded", () => {
  const API_URL = "http://localhost:5000";
  const tbody = document.getElementById("tbody");
  const info = document.getElementById("info");
  const empty = document.getElementById("empty");

  // ====== Load Headers ======

  function getDiffClass(diff) {
    const absDiff = Math.abs(diff);
    if (absDiff <= 0.1) return "text-success"; // hijau
    if (absDiff <= 0.5) return "text-warning"; // kuning
    return "text-danger"; // merah
  }

  async function loadHeaders() {
    try {
      info.classList.remove("d-none");
      info.textContent = "⏳ Memuat riwayat...";

      const res = await fetch(`${API_URL}/penimbangan/headers`);
      const data = await res.json();

      tbody.innerHTML = "";

      if (data.length === 0) {
        empty.classList.remove("d-none");
        info.classList.add("d-none");
        return;
      }

      data.forEach((row, idx) => {
        const diff = row.total_aktual - row.total_target;

        const tr = document.createElement("tr");
        tr.innerHTML = `
  <td>${idx + 1}</td>
  <td>${row.timestamp}</td>
  <td>${row.produk}</td>
  <td class="text-end">${row.total_target.toFixed(4)}</td>
  <td class="text-end">${row.total_aktual.toFixed(4)}</td>
  <td class="text-end ${getDiffClass(diff)}">
    ${diff.toFixed(4)}
  </td>
  <td>
    <div class="d-flex gap-2">
      <button class="btn btn-sm btn-outline-secondary" data-action="detail" data-id="${row.penimbangan_id}">Detail</button>
      <button class="btn btn-sm btn-outline-primary" data-action="print" data-id="${row.penimbangan_id}">Print</button>
    </div>
  </td>
`;

        tbody.appendChild(tr);
      });

      info.classList.add("d-none");
      empty.classList.add("d-none");
    } catch (err) {
      console.error("❌ Gagal load headers:", err);
      info.textContent = "❌ Gagal memuat data.";
    }
  }

  // ====== Show Detail as Expand Row ======
  async function toggleDetailRow(btn, penimbanganId) {
    const tr = btn.closest("tr");

    // cek kalau detail sudah ada → hapus
    if (
      tr.nextElementSibling &&
      tr.nextElementSibling.classList.contains("detail-row")
    ) {
      tr.nextElementSibling.remove();
      return;
    }

    // fetch detail
    const res = await fetch(`${API_URL}/penimbangan/${penimbanganId}/detail`);
    const data = await res.json();

    // buat row baru
    const detailTr = document.createElement("tr");
    detailTr.className = "detail-row";
    detailTr.innerHTML = `
      <td colspan="7">
        <div class="p-2 bg-light border rounded">
          <table class="table table-sm mb-0">
            <thead>
              <tr>
                <th>#</th>
                <th>Bahan</th>
                <th class="text-end">Target (mg)</th>
                <th class="text-end">Aktual (mg)</th>
                <th class="text-end">Selisih</th>
              </tr>
            </thead>
            <tbody>
              ${data
                .map(
                  (d, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>${d.bahan}</td>
                  <td class="text-end">${d.target.toFixed(4)}</td>
                  <td class="text-end">${d.aktual.toFixed(4)}</td>

                  <td class="text-end ${
                    Math.abs(d.aktual - d.target) > 0.5
                      ? "text-danger"
                      : "text-success"
                  }">
                    ${(d.aktual - d.target).toFixed(4)}
                  </td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </td>
    `;

    // sisipkan setelah row utama
    tr.insertAdjacentElement("afterend", detailTr);
  }

  // ====== Event Delegation for Detail Button ======
  tbody.addEventListener("click", (e) => {
    if (e.target.dataset.action === "detail") {
      const pid = e.target.dataset.id;
      toggleDetailRow(e.target, pid);
    }
    if (e.target.dataset.action === "print") {
      const pid = e.target.dataset.id;
      // Buka halaman struk dan auto-print
      window.location.href = `../home/struk.html?id=${pid}&auto=1`;
    }
  });

  // Init
  loadHeaders();
});
