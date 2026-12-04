// What this file does in E-Reclaim:
// Main React screen (Day 2 version) — checks live connection to FastAPI, Postgres (PostGIS),
// Redis, and lets you test the background Celery worker from the browser.

import { useEffect, useState } from 'react' // React hooks for storing state & running code on page load

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000' // Reads API URL injected by Docker Compose

export default function App() {
  const [health, setHealth] = useState(null) // Stores JSON returned from GET /health
  const [workerReply, setWorkerReply] = useState(null) // Stores reply from POST /health/worker
  const [error, setError] = useState(null) // Stores error message if API is unreachable

  const fetchHealth = async () => { // Calls FastAPI /health to check Postgres & Redis
    setError(null) // Clear any old error first
    try {
      const res = await fetch(`${API_URL}/health`) // Send GET request to backend container
      const data = await res.json() // Parse JSON response
      setHealth(data) // Save status into React state so UI updates
    } catch (err) {
      setError(err.message) // Display friendly error if API is down
    }
  }

  const testWorker = async () => { // Sends a test job to Celery worker via FastAPI
    setWorkerReply('Sending ping to Celery worker...') // Immediate feedback while waiting
    try {
      const res = await fetch(`${API_URL}/health/worker`, { method: 'POST' }) // Trigger POST /health/worker
      const data = await res.json() // Parse worker's reply
      setWorkerReply(`${data.result} (task: ${data.task_id})`) // Show "pong from E-Reclaim worker"
    } catch (err) {
      setWorkerReply(`Error: ${err.message}`) // Show error if worker didn't respond
    }
  }

  useEffect(() => { // Runs once automatically as soon as the page opens
    fetchHealth()
  }, [])

  return (
    <main style={{ maxWidth: 720, margin: '48px auto', padding: '0 20px' }}>
      <h1 style={{ fontSize: 28, marginBottom: 6 }}>E-Reclaim — Day 2 Stack Check</h1>
      <p style={{ color: '#475569', marginTop: 0 }}>
        Verifying all 5 Docker containers: web, api, worker, postgres (PostGIS), and redis.
      </p>

      <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 20, marginTop: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: 18, margin: 0 }}>Service Connectivity</h2>
          <button onClick={fetchHealth} style={{ padding: '6px 12px', cursor: 'pointer' }}>
            Refresh
          </button>
        </div>

        {/* Show error banner only if API failed to respond */}
        {error && <p style={{ color: '#dc2626' }}>API unreachable: {error}</p>}

        {/* Show service statuses once /health returns JSON */}
        {health && (
          <ul style={{ lineHeight: 1.9, paddingLeft: 20 }}>
            <li><strong>API Status:</strong> {health.status}</li>
            <li><strong>PostgreSQL:</strong> {health.postgres}</li>
            <li><strong>PostGIS Version:</strong> {health.postgis_version || 'unavailable'}</li>
            <li><strong>Redis:</strong> {health.redis}</li>
          </ul>
        )}

        <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
          <button onClick={testWorker} style={{ padding: '8px 14px', cursor: 'pointer' }}>
            Ping Celery Worker
          </button>
          {/* Display Celery worker reply once returned */}
          {workerReply && <p style={{ marginTop: 10, color: '#0f766e' }}>{workerReply}</p>}
        </div>
      </div>
    </main>
  )
}
