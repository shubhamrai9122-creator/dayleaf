// Entry for the public demo: the same dashboard, rendered as a static single-page
// app with the journal kept in localStorage (see app/journal.ts).
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import Dashboard from "../app/dashboard"
import "../app/globals.css"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Dashboard />
  </StrictMode>,
)
