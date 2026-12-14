// What this file does in E-Reclaim:
// Entry point that mounts our main <App /> component into the <div id="root"> in index.html.

import React from 'react' // Core React library
import ReactDOM from 'react-dom/client' // Connects React to the browser DOM
import App from './App.jsx' // Our main page component
import './index.css' // Tailwind CSS & design tokens

ReactDOM.createRoot(document.getElementById('root')).render( // Finds #root in index.html and renders React inside it
  <React.StrictMode> {/* Helps catch silly React bugs during development */}
    <App />
  </React.StrictMode>
)
