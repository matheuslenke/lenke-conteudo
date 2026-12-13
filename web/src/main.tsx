import "./styles/index.css"

import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { App } from "./App"
import { applyPrefs } from "./lib/prefs"

applyPrefs()
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>)
