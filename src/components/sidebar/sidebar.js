(function () {
  const links = document.querySelectorAll(".sidebar .nav-link");
  if (!links.length) return;
  const path = window.location.pathname.replace(/\\/g, "/");

  links.forEach((a) => {
    const norm = (s) => (s || "").split("/pages/").pop();
    if (norm(path).endsWith(norm(a.getAttribute("href")))) {
      a.classList.add("active");
    }
  });

  // === EXIT BUTTON ===
  const exitBtn = document.getElementById("exit-app");
  if (exitBtn) {
    exitBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (window.components && window.components.exitApp) {
        window.components.exitApp(); // kirim ke preload
      } else {
        console.warn("⚠️ exitApp API belum tersedia");
      }
    });
  }
})();
