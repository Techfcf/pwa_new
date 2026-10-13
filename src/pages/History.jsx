import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const History = () => {
    const { user } = useAuth()
    const navigate = useNavigate()
    const [meetings, setMeetings] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')

    useEffect(() => {
        const fetchHistory = async () => {
            // Robust identification: Context -> LocalStorage -> Null
            const savedUser = JSON.parse(localStorage.getItem('user') || '{}')
            const userIdentifier = user?.email || savedUser.email || user?.id || savedUser.id

            if (!userIdentifier) {
                console.warn('No user identifier found for history')
                setLoading(false)
                return
            }

            setLoading(true)

            // 1. Quick load from Cache
            const { getCachedData } = await import('../utils/indexedDB')
            const cached = await getCachedData(`history_${userIdentifier}`)
            if (cached && cached.length > 0) {
                setMeetings(cached)
                setLoading(false)
            }

            // 2. Fetch fresh from API
            try {
                const res = await api.getMyMeetings(userIdentifier)
                // Backend returns { success: true, meetings: [...], count: X }
                if (res.data && res.data.success) {
                    const freshMeetings = res.data.meetings || []
                    setMeetings(freshMeetings)

                    // Update cache for next time
                    const { cacheData } = await import('../utils/indexedDB')
                    await cacheData(`history_${userIdentifier}`, freshMeetings)
                }
            } catch (err) {
                console.error("Failed to fetch history:", err)
            } finally {
                setLoading(false)
            }
        }
        fetchHistory()
    }, [user])

    const filteredMeetings = meetings.filter(m => {
        const q = searchQuery.toLowerCase()
        return (
            (m.project_code || '').toLowerCase().includes(q) ||
            (m.village || '').toLowerCase().includes(q) ||
            (m.facilitator_name || '').toLowerCase().includes(q) ||
            (m.project_name_full || '').toLowerCase().includes(q)
        )
    })

    return (
        <div className="app-container">
            <header className="header-beast animate-slide-up">
                <button onClick={() => navigate('/crp/dashboard')} className="glass" style={{ padding: '10px', color: 'white', cursor: 'pointer' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem' }}>MY HISTORY</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{filteredMeetings.length} / {meetings.length} Forms</p>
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
                    placeholder="Search by village, project, or CRP name..."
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

            <div className="animate-slide-up" style={{ paddingBottom: '30px' }}>
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-secondary)' }}>Loading your records...</div>
                ) : meetings.length === 0 ? (
                    <div className="glass" style={{ textAlign: 'center', padding: '50px' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '15px' }}>📭</div>
                        <h4 style={{ color: 'white', marginBottom: '10px' }}>No Submissions Yet</h4>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Fill your first survey form to see it here.</p>
                        <button className="beast-btn" style={{ marginTop: '20px' }} onClick={() => navigate('/')}>Dashboard</button>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        {filteredMeetings.length === 0 ? (
                            <div className="glass" style={{ textAlign: 'center', padding: '30px' }}>
                                <div style={{ fontSize: '2rem', marginBottom: '10px' }}>🔍</div>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No results found for "{searchQuery}"</p>
                            </div>
                        ) : null}
                        {filteredMeetings.map((m) => (
                            <div key={m.id} className="glass" style={{ padding: '20px', position: 'relative' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                    <span style={{ color: 'var(--primary)', fontSize: '0.7rem', fontWeight: 'bold', background: 'rgba(0, 230, 118, 0.1)', padding: '2px 8px', borderRadius: '4px' }}>
                                        {m.project_code}
                                    </span>
                                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                                        {new Date(m.meeting_date).toLocaleDateString()}
                                    </span>
                                </div>
                                <h4 style={{ color: 'white', fontSize: '1rem', marginBottom: '5px' }}>{m.project_name_full || m.project_code}</h4>
                                <div style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '15px' }}>
                                    Village: <span style={{ color: 'white' }}>{m.village}</span> • FPIC: <span style={{ color: 'white' }}>{m.facilitator_name}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                        Participants: <span style={{ color: 'white' }}>{m.total_participants}</span>
                                    </span>
                                    <button
                                        className="glass"
                                        style={{ padding: '6px 12px', fontSize: '0.75rem', color: 'var(--primary)', cursor: 'pointer' }}
                                        onClick={() => {
                                            navigate(`/crp/survey/${m.project_code || 'FCF011'}/edit/${m.id}`)
                                        }}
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

export default History
