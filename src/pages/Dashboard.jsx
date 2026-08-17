import React, { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'


const Dashboard = () => {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (!user) return;

        const fetchData = async () => {
            const { getCachedData, cacheData } = await import('../utils/indexedDB')
            const cacheKey = `projects_${user.email}`

            // Load from IndexedDB cache first
            const cachedProjects = await getCachedData(cacheKey)
            if (cachedProjects) {
                setProjects(cachedProjects)
                setLoading(false)
            }

            try {
                const projRes = await api.getProjects(user.email)
                let data = projRes.data.projects || []

                // Role-based filtering: admins see all, others see only assigned projects
                if (user.role !== 'admin') {
                    const userProjectIds = user.project_ids   // e.g. [1, 2, 3]
                    const userProjectCodes = user.project_codes || (user.project_code ? [user.project_code] : [])

                    if (Array.isArray(userProjectIds) && userProjectIds.length > 0) {
                        data = data.filter(p => userProjectIds.includes(p.id) || userProjectCodes.includes(p.project_code))
                    } else if (userProjectCodes.length > 0) {
                        data = data.filter(p => userProjectCodes.includes(p.project_code))
                    } else {
                        data = [] // No project assigned
                    }
                }

                setProjects(data)
                // Update IndexedDB cache
                await cacheData(cacheKey, data)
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
                    <div className="logo-text" style={{ fontSize: '1.5rem' }}>DASHBOARD</div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button onClick={() => navigate('/history')} className="glass" style={{ padding: '6px 12px', color: 'var(--primary)', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        HISTORY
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
                    <h3 style={{ fontSize: '1.1rem', color: 'var(--primary)', marginBottom: '15px' }}>AVAILABLE PROJECTS</h3>
                </div>

                <div style={{ display: 'grid', gap: '20px' }}>
                    {loading ? (
                        <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                            <div className="loading-spinner"></div>
                            <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>Loading...</p>
                        </div>
                    ) : (
                        projects.map((project, index) => (
                            <Link
                                to={`/crp/survey/${project.project_code}`}
                                key={project.project_code}
                                style={{ textDecoration: 'none', color: 'inherit' }}
                                className={`animate-slide-up stagger-${index % 3 + 1}`}
                            >
                                <div className="beast-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <div>
                                        <h4 style={{ fontSize: '1.2rem', marginBottom: '5px' }}>{project.project_name}</h4>
                                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                                            <span style={{ fontSize: '0.75rem', background: 'rgba(0, 230, 118, 0.1)', color: 'var(--primary)', padding: '2px 8px', borderRadius: '4px', fontWeight: '600' }}>
                                                {project.project_code}
                                            </span>
                                        </div>
                                    </div>
                                    <div style={{ color: 'var(--primary)' }}>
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

export default Dashboard
