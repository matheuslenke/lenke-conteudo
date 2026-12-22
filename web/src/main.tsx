import "./styles/index.css"

import { lazy, StrictMode, Suspense } from "react"
import { createRoot } from "react-dom/client"

import { App } from "./App"
import { applyPrefs } from "./lib/prefs"

const PublicDesign = lazy(() => import("./views/PublicDesign").then((m) => ({ default: m.PublicDesign })))
// /design é a única página do app aberta sem login (o servidor entrega a casca sem sessão).
const isPublicDesign = /^\/design\/?$/.test(location.pathname)

applyPrefs()
createRoot(document.getElementById("root")!).render(
  <StrictMode>{isPublicDesign ? <Suspense fallback={null}><PublicDesign /></Suspense> : <App />}</StrictMode>,
)
