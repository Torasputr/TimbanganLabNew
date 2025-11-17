document.addEventListener("DOMContentLoaded", () => {
  const modalEl = document.getElementById("generalModal");
  const modalTitle = modalEl.querySelector(".modal-title");
  const modalBody = modalEl.querySelector(".modal-body");
  const btnYes = modalEl.querySelector("#modalYesBtn");
  const btnNo = modalEl.querySelector("#modalNoBtn");

  let bsModal = new bootstrap.Modal(modalEl);
  let yesCallback = null;

  // Show function → dipanggil dari index.js
  window.generalModal = {
    show({ title = "Konfirmasi", body = "", onYes = null }) {
      modalTitle.textContent = title;
      modalBody.textContent = body;
      yesCallback = onYes;
      bsModal.show();
    },
  };

  // Tombol Yes
  btnYes.addEventListener("click", () => {
    if (typeof yesCallback === "function") {
      yesCallback(); // Jalankan callback
    }
    bsModal.hide();
  });

  // Tombol No
  btnNo.addEventListener("click", () => {
    bsModal.hide();
  });
});
