// Aplica o tema salvo antes da primeira pintura (evita flash claro/escuro).
try {
  var p = JSON.parse(localStorage.getItem("lenke-prefs") || "{}")
  var t = p.theme && p.theme !== "system" ? p.theme : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]').setAttribute("content", t === "dark" ? "#0b0b10" : "#f2f2f7")
} catch (e) {}
