import { useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function App() {
  const [health, setHealth] = useState(null)
  const [workerReply, setWorkerReply] = useState(null)
  const [error, setError] = useState(null)

  const fetchHealth = async () => {
    setError(null)
    try {
      const res = await fetch(`${API_URL}/health`)
      const data = await res.json()
      setHealth(data)
    } catch (err) {
      setError(err.message)
    }
  }

  const testWorker = async () => {
    setWorkerReply('Sending ping to Celery worker...')
    try {
      const res = await fetch(`${API_URL}/health/worker`, { method: 'POST' })
      const data = await res.json()
      setWorkerReply(`${data.result} (task: ${data.task_id})`)
    } catch (err) {
      setWorkerReply(`Error: ${err.message}`)
    }
  }

  useEffect(() => {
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

        {error && <p style={{ color: '#dc2626' }}>API unreachable: {error}</p>}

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
          {workerReply && <p style={{ marginTop: 10, color: '#0f766e' }}>{workerReply}</p>}
        </div>
      </div>
    </main>
  )
}
