document.addEventListener("DOMContentLoaded", async () => {
  if (!window.components?.load) {
    console.error(
      "[ERROR | MOUNT] window.components.load missing (check preload.js)"
    );
    return;
  }

  const toAbs = (p) => (p || "").replace(/^\.?\/*/, "");

  const nodes = document.querySelectorAll("[data-component]");

  for (const el of nodes) {
    const name = el.dataset.component;

    const htmlPath = toAbs(
      el.dataset.html || `/components/${name}/${name}.html`
    );
    const jsPath = toAbs(
      el.dataset.html || `../../../components/${name}/${name}.js`
    );

    try {
      el.innerHTML = await window.components.load(htmlPath);
      await new Promise((res) => {
        const s = document.createElement("script");
        s.src = jsPath;
        s.onload = res;
        s.onerror = res;
        document.body.appendChild(s);
      });
    } catch (e) {
      console.error(`[MOUNT: ${name}]: `, e);
      el.innerHTML = `<div class="alert alert-danger m-0">Gagal memuat ${name}</div>`;
    }
  }
});
