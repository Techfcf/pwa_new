import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'


const MonitoringDashboard = () => {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchData = async () => {
            try {
                const projRes = await api.getMonitoringProjects()
                let data = projRes.data.projects || []

                // Role-based filtering: admins see all, others see only assigned projects
                if (user && user.role !== 'admin') {
                    const userProjectIds = user.project_ids
                    const userProjectCodes = user.project_codes || (user.project_code ? [user.project_code] : [])

                    if (Array.isArray(userProjectIds) && userProjectIds.length > 0) {
                        data = data.filter(p => userProjectIds.includes(p.id) || userProjectCodes.includes(p.project_code))
                    } else if (userProjectCodes.length > 0) {
                        data = data.filter(p => userProjectCodes.includes(p.project_code))
                    } else {
                        data = []
                    }
                }

                setProjects(data)
            } catch (error) {
                console.error('Failed to fetch data:', error)
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [user])

    return (
        <div className="app-container">
            <header className="header-beast animate-slide-up" style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ flex: '1 1 auto', minWidth: '150px' }}>
                    <div className="logo-text" style={{ fontSize: '1.2rem' }}>MONITORING DASHBOARD</div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Module 3 • Project Selection</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button onClick={() => navigate('/monitoring/history')} className="glass" style={{ padding: '6px 12px', color: '#ffab40', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', whiteSpace: 'nowrap', border: '1px solid #ffab40' }}>
                        📜 HISTORY
                    </button>
                    <button onClick={() => navigate('/')} className="glass" style={{ padding: '6px 12px', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        HOME
                    </button>
                    <button onClick={logout} className="glass" style={{ padding: '6px 12px', color: '#ff6b6b', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        LOGOUT
                    </button>
                </div>
            </header>

            <div style={{ marginBottom: '40px' }}>
                <div style={{ marginBottom: '20px' }} className="animate-slide-up stagger-1">
                    <h3 style={{ fontSize: '1.1rem', color: '#ffab40', marginBottom: '15px' }}>SELECT PROJECT FOR MONITORING</h3>
                </div>

                <div style={{ display: 'grid', gap: '20px' }}>
                    {loading ? (
                        <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                            <div className="loading-spinner"></div>
                            <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>Loading Projects...</p>
                        </div>
                    ) : (
                        projects.map((project, index) => (
                            <Link
                                to={`/monitoring/survey/${project.project_code}`}
                                key={project.project_code}
                                style={{ textDecoration: 'none', color: 'inherit' }}
                                className={`animate-slide-up stagger-${index % 3 + 1}`}
                            >
                                <div className="beast-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid #ffab40' }}>
                                    <div>
                                        <h4 style={{ fontSize: '1.2rem', marginBottom: '5px' }}>{project.project_name}</h4>
                                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.75rem', background: 'rgba(255, 171, 64, 0.1)', color: '#ffab40', padding: '2px 8px', borderRadius: '4px', fontWeight: '600' }}>
                                                {project.project_code}
                                            </span>
                                        </div>
                                    </div>
                                    <div style={{ color: '#ffab40' }}>
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                                    </div>
                                </div>
                            </Link>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}

export default MonitoringDashboard
