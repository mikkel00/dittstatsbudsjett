// Read the preference before the first paint. A blocked storage API is harmless.
(() => {
  const root = document.documentElement;
  try {if (localStorage.getItem("statsatlas-theme")==="dark") root.dataset.theme = "dark";} catch {}
  document.addEventListener("DOMContentLoaded",()=>{
    const b = document.getElementById("theme");
    function sync() {
      const dark=root.dataset.theme==="dark";
      b.setAttribute("aria-pressed", String(dark));
      b.title = dark ? "Bytt til lyst tema" : "Bytt til mørkt tema";
      b.querySelector("span").textContent = dark ? "Lyst" : "Mørkt";
      document.querySelector('[name="theme-color"]').content = dark?"#0d1613":"#ffffff";
    }
    b.onclick = () => {
      root.dataset.theme = root.dataset.theme==="dark"?"light":"dark";
      try {localStorage.setItem("statsatlas-theme",root.dataset.theme);} catch {}
      sync();
    };
    sync();
  });
})();
