// Aplica o tema salvo antes da primeira pintura (evita flash claro/escuro).
try {
  var p = JSON.parse(localStorage.getItem("lenke-prefs") || "{}")
  var pt = p.theme || "dark"
  var t = pt !== "system" ? pt : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]').setAttribute("content", t === "dark" ? "#07070b" : "#f4f6ff")
} catch (e) {}
