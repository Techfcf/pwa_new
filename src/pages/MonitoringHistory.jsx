import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const MonitoringHistory = () => {
    const navigate = useNavigate()
    const { user } = useAuth()
    const [surveys, setSurveys] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')

    const filteredSurveys = surveys.filter(s => {
        const q = searchQuery.toLowerCase()
        return (
            (s.farmer_name || '').toLowerCase().includes(q) ||
            (s.farmer_id || '').toLowerCase().includes(q) ||
            (s.village || '').toLowerCase().includes(q) ||
            (s.block || '').toLowerCase().includes(q) ||
            (s.project || '').toLowerCase().includes(q)
        )
    })


    useEffect(() => {
        const fetchHistory = async () => {
            try {
                // Fetching for the current user
                const res = await api.getMonitoringSurveys(user?.email)
                if (res.data.success) {
                    setSurveys(res.data.surveys || [])
                }
            } catch (err) {
                console.error('Failed to fetch monitoring history:', err)
            } finally {
                setLoading(false)
            }
        }
        fetchHistory()
    }, [user])



    return (
        <div className="app-container">
            <header className="header-beast animate-slide-up">
                <button onClick={() => navigate('/monitoring/dashboard')} className="glass" style={{ padding: '10px', color: 'white' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem' }}>MONITORING HISTORY</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Module 3 • {filteredSurveys.length} / {surveys.length} Records</p>
                </div>
            </header>

            {/* Search Bar */}
            <div className="animate-slide-up" style={{ marginBottom: '15px', position: 'relative' }}>
                <svg
                    width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }}
                >
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                    type="text"
                    className="beast-input"
                    placeholder="Search by farmer name, ID, village, block, project..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={{ paddingLeft: '40px', paddingRight: searchQuery ? '40px' : '14px' }}
                />
                {searchQuery && (
                    <button
                        onClick={() => setSearchQuery('')}
                        style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.1rem', lineHeight: 1 }}
                    >✕</button>
                )}
            </div>



            <div className="history-list">
                {loading ? (
                    <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                        <div className="loading-spinner"></div>
                        <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>Loading History...</p>
                    </div>
                ) : filteredSurveys.length > 0 ? (
                    filteredSurveys.map((survey, index) => (
                        <div
                            key={survey.id}
                            className={`beast-card animate-slide-up stagger-${(index % 5) + 1}`}
                            style={{ marginBottom: '15px', borderLeft: '4px solid #ffab40' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <h4 style={{ fontSize: '1.1rem', marginBottom: '5px' }}>{survey.farmer_name}</h4>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>ID: {survey.farmer_id}</p>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '5px' }}>
                                        📍 {survey.village}, {survey.block}
                                    </p>
                                    <p style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.3)', marginTop: '3px' }}>
                                        👤 Submitted By: {survey.submitted_by || 'Unknown'}
                                    </p>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '0.75rem', color: '#ffab40', fontWeight: 'bold' }}>
                                        {new Date(survey.created_at).toLocaleDateString()}
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginTop: '5px' }}>
                                        {survey.project}
                                    </div>
                                </div>
                            </div>
                            <div style={{ marginTop: '15px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', gap: '10px' }}>
                                <span style={{ fontSize: '0.7rem', background: 'rgba(255, 171, 64, 0.1)', color: '#ffab40', padding: '2px 8px', borderRadius: '4px' }}>
                                    {survey.in_which_year_was_this_plantation_done} Plantation
                                </span>
                                <span style={{ fontSize: '0.7rem', background: 'rgba(255, 171, 64, 0.1)', color: '#64ffda', padding: '2px 8px', borderRadius: '4px' }}>
                                    {survey.area_of_the_land_parcel_in_ha} HA
                                </span>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="glass" style={{ padding: '60px', textAlign: 'center' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '15px' }}>🏜️</div>
                        <p style={{ color: 'var(--text-secondary)' }}>No monitoring records found.</p>
                    </div>
                )}
            </div>
        </div>
    )
}

export default MonitoringHistory
