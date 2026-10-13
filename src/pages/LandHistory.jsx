import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'

const LandHistory = () => {
    const navigate = useNavigate()
    const { user } = useAuth()
    const [meetings, setMeetings] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                // Pass user email to backend for filtering
                const res = await api.getModule3Farmers(user?.email)
                setMeetings(res?.data?.farmers || [])
            } catch (error) {
                console.error("Failed to fetch history:", error)
            } finally {
                setLoading(false)
            }
        }
        fetchHistory()
    }, [user])

    const filteredMeetings = meetings.filter(m => {
        const q = searchQuery.toLowerCase()
        return (
            (m.farmerName || '').toLowerCase().includes(q) ||
            (m.village || '').toLowerCase().includes(q) ||
            (m.district || '').toLowerCase().includes(q) ||
            (m.project_code || m.project_name || '').toLowerCase().includes(q)
        )
    })

    return (
        <div className="app-container">
            <header className="header-beast animate-slide-up">
                <button onClick={() => navigate('/land/dashboard')} className="glass" style={{ padding: '10px', color: 'white', cursor: 'pointer' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem', color: '#64ffda' }}>SURVEY HISTORY</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Module 2 • {filteredMeetings.length} / {meetings.length} Records</p>
                </div>
            </header>

            {/* Search Bar */}
            <div className="animate-slide-up" style={{ padding: '0 20px', marginBottom: '15px', position: 'relative' }}>
                <svg
                    width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    style={{ position: 'absolute', left: '34px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)', pointerEvents: 'none' }}
                >
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                    type="text"
                    className="beast-input"
                    placeholder="Search by farmer, village, district..."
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

            <div style={{ marginBottom: '80px', padding: '0 20px' }}>
                {loading ? (
                    <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                        <div className="loading-spinner"></div>
                        <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>Loading History...</p>
                    </div>
                ) : meetings.length === 0 ? (
                    <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '15px' }}>📭</div>
                        <p style={{ color: 'var(--text-secondary)' }}>No submissions found.</p>
                        <button onClick={() => navigate('/land/dashboard')} className="beast-btn" style={{ marginTop: '20px' }}>
                            Start New Survey
                        </button>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        {filteredMeetings.length === 0 && searchQuery ? (
                            <div className="glass" style={{ padding: '30px', textAlign: 'center' }}>
                                <div style={{ fontSize: '2rem', marginBottom: '10px' }}>🔍</div>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No results for "{searchQuery}"</p>
                            </div>
                        ) : null}
                        {filteredMeetings.map((m, index) => (
                            <div key={m.id || index} className="glass animate-slide-up" style={{ padding: '20px', position: 'relative' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                    <span style={{ color: 'var(--primary)', fontSize: '0.7rem', fontWeight: 'bold', background: 'rgba(0, 230, 118, 0.1)', padding: '2px 8px', borderRadius: '4px' }}>
                                        {m.project_name || m.project_code || 'MODULE 3'}
                                    </span>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                                        {new Date(m.created_at).toLocaleDateString()}
                                    </span>
                                </div>
                                <h4 style={{ color: 'white', fontSize: '1.1rem', marginBottom: '5px' }}>{m.farmerName}</h4>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '15px' }}>
                                    Village: <span style={{ color: 'white' }}>{m.village}</span> • Contact: <span style={{ color: 'white' }}>{m.contact}</span> • Gender: <span style={{ color: 'white' }}>{m.gender || 'N/A'}</span>
                                    {m.intervention_area_type && (
                                        <>
                                            {' • '}
                                            <span style={{
                                                color: m.intervention_area_type === 'Existing' ? '#64ffda' : '#ffd700',
                                                fontWeight: 'bold',
                                                background: m.intervention_area_type === 'Existing' ? 'rgba(100, 255, 218, 0.1)' : 'rgba(255, 215, 0, 0.1)',
                                                padding: '2px 6px',
                                                borderRadius: '3px'
                                            }}>
                                                {m.intervention_area_type}
                                            </span>
                                        </>
                                    )}
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                            Location: <span style={{ color: 'white' }}>{m.district}, {m.state}</span>
                                        </span>
                                        <div style={{ display: 'flex', gap: '10px' }}>
                                            <span style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 'bold' }}>
                                                🗺️ {m.totalParcels || 0} Parcels
                                            </span>
                                            <span style={{ fontSize: '0.7rem', color: '#ffab40', fontWeight: 'bold' }}>
                                                📏 {m.totalArea || 0} HA
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        className="glass"
                                        style={{ padding: '6px 12px', fontSize: '0.75rem', color: 'var(--primary)', cursor: 'pointer' }}
                                        onClick={() => navigate(`/land/survey/${m.project_code || 'FCF011'}`, { state: { editMode: true, farmerId: m.id } })}
                                    >
                                        VIEW / EDIT
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

export default LandHistory
