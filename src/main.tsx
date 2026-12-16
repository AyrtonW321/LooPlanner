import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import App from "./App"
import ErrorBoundary from "./components/ErrorBoundary"
import { UserDocProvider } from "./lib/data/userDoc"
import { initMonitoring } from "./lib/monitoring"
import "./index.css"

initMonitoring()

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <UserDocProvider>
          <App />
        </UserDocProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
)
