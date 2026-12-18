import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import Dashboard from "../app/dashboard"
import "../app/globals.css"
import "./access.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Dashboard />
  </StrictMode>,
)
