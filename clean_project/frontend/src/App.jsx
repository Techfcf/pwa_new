import { useState, useEffect } from 'react'
import axios from 'axios'
import './index.css'

function App() {
  const [status, setStatus] = useState('Checking...')
  const [dbStatus, setDbStatus] = useState('Unknown')
  const [farmers, setFarmers] = useState([])
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    setLoading(true)
    try {
      // Check Health
      const healthRes = await axios.get('http://localhost:5001/api/health')
      setStatus(healthRes.data.message)
      setDbStatus('Connected')

      // Fetch Farmers
      const farmerRes = await axios.get('http://localhost:5001/api/farmers')
      setFarmers(farmerRes.data)

      // Fetch Documents
      const docRes = await axios.get('http://localhost:5001/api/documents')
      setDocuments(docRes.data)
    } catch (error) {
      setStatus('Backend unreachable')
      setDbStatus('Disconnected')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  return (
    <div className="card">
      <h1>Fullstack Setup</h1>
      <p style={{ color: '#94a3b8', fontSize: '1.2rem' }}>
        React Frontend + Node.js Backend + PostgreSQL
      </p>
      
      <div className="status-container" style={{ margin: '2rem 0' }}>
        <div>
          <strong>Backend Status:</strong>
          <span className={`status-badge ${status === 'Backend unreachable' ? 'status-offline' : 'status-online'}`}>
            {status}
          </span>
        </div>
        
        <div style={{ marginTop: '1rem' }}>
          <strong>Database Status:</strong>
          <span className={`status-badge ${dbStatus === 'Disconnected' ? 'status-offline' : 'status-online'}`}>
            {dbStatus}
          </span>
        </div>
      </div>

      <div className="table-container" style={{ marginTop: '3rem', overflowX: 'auto' }}>
        <h2 style={{ color: '#38bdf8', marginBottom: '1.5rem' }}>Farmer Data Table</h2>
        {farmers.length > 0 ? (
          <table className="custom-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Village</th>
                <th>Area (Acre)</th>
                <th>Tree Type</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {farmers.map((farmer) => (
                <tr key={farmer.id}>
                  <td>{farmer.id}</td>
                  <td>{farmer.name}</td>
                  <td>{farmer.village}</td>
                  <td>{farmer.area}</td>
                  <td>{farmer.tree_type}</td>
                  <td>{new Date(farmer.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={{ color: '#64748b' }}>No data found in farmer_data table.</p>
        )}
      </div>

      <div className="table-container" style={{ marginTop: '3rem', overflowX: 'auto' }}>
        <h2 style={{ color: '#38bdf8', marginBottom: '1.5rem' }}>Documents Table</h2>
        {documents.length > 0 ? (
          <table className="custom-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Title</th>
                <th>Category</th>
                <th>Description</th>
                <th>File URL</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id}>
                  <td>{doc.id}</td>
                  <td>{doc.title}</td>
                  <td>{doc.category}</td>
                  <td>{doc.description}</td>
                  <td><a href={doc.file_url} target="_blank" rel="noreferrer" style={{ color: '#38bdf8' }}>View File</a></td>
                  <td>{new Date(doc.uploaded_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={{ color: '#64748b' }}>No data found in documents table.</p>
        )}
      </div>

      <button onClick={fetchData} disabled={loading}>
        {loading ? 'Refreshing...' : 'Refresh Data'}
      </button>

      <div style={{ marginTop: '3rem', fontSize: '0.9rem', color: '#64748b' }}>
        <p>Edit <code>backend/.env</code> to configure your local PostgreSQL credentials.</p>
        <p>Make sure PostgreSQL is running on port 5432.</p>
      </div>
    </div>
  )
}

export default App
