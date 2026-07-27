import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'

const TrainingHistory = () => {
    const navigate = useNavigate()
    const { user } = useAuth()
    const [trainings, setTrainings] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchHistory = async () => {
            const userIdentifier = user?.email
            if (!userIdentifier) {
                setLoading(false)
                return
            }

            const { getCachedData, cacheData } = await import('../utils/indexedDB')
            const cached = await getCachedData(`history_training_${userIdentifier}`)
            if (cached?.length > 0) {
                setTrainings(cached)
                setLoading(false)
            }

            try {
                const res = await api.getTrainingRecords(userIdentifier)
                if (res.data?.success) {
                    const records = res.data.trainings || []
                    setTrainings(records)
                    await cacheData(`history_training_${userIdentifier}`, records)
                }
            } catch (err) {
                console.error('Failed to fetch training history:', err)
            } finally {
                setLoading(false)
            }
        }
        fetchHistory()
    }, [user])

    return (
        <div className="app-container">
            <header className="header-beast animate-slide-up">
                <button onClick={() => navigate('/training/dashboard')} className="glass" style={{ padding: '10px', color: 'white' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem' }}>TRAINING HISTORY</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Training Module • {trainings.length} Records</p>
                </div>
            </header>

            <div className="history-list">
                {loading ? (
                    <div className="glass" style={{ padding: '40px', textAlign: 'center' }}>
                        <div className="loading-spinner"></div>
                        <p style={{ marginTop: '15px', color: 'var(--text-secondary)' }}>Loading History...</p>
                    </div>
                ) : trainings.length > 0 ? (
                    trainings.map((record, index) => (
                        <div
                            key={record.id}
                            className={`beast-card animate-slide-up stagger-${(index % 5) + 1}`}
                            style={{ marginBottom: '15px', borderLeft: '4px solid #b388ff' }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <h4 style={{ fontSize: '1.1rem', marginBottom: '5px' }}>{record.training_type || 'Training'}</h4>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                        Theme: {record.training_theme || 'N/A'}
                                    </p>
                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '5px' }}>
                                        📍 {record.village}, {record.block}
                                    </p>
                                    <p style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.3)', marginTop: '3px' }}>
                                        👤 {record.submitted_by || 'Unknown'}
                                    </p>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '0.75rem', color: '#b388ff', fontWeight: 'bold' }}>
                                        {record.date_of_training ? new Date(record.date_of_training).toLocaleDateString() : '—'}
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.4)', marginTop: '5px' }}>
                                        {record.project_code}
                                    </div>
                                </div>
                            </div>
                            <div style={{ marginTop: '15px', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                    <span style={{ fontSize: '0.7rem', background: 'rgba(179, 136, 255, 0.1)', color: '#b388ff', padding: '2px 8px', borderRadius: '4px' }}>
                                        Total: {record.total_participants ?? 0}
                                    </span>
                                    <span style={{ fontSize: '0.7rem', background: 'rgba(179, 136, 255, 0.1)', color: '#64ffda', padding: '2px 8px', borderRadius: '4px' }}>
                                        M: {record.male_participants ?? 0} / F: {record.female_participants ?? 0}
                                    </span>
                                </div>
                                <button
                                    className="glass"
                                    style={{ padding: '6px 14px', fontSize: '0.75rem', color: '#b388ff', cursor: 'pointer', fontWeight: '600', border: '1px solid rgba(179,136,255,0.3)', borderRadius: '6px', whiteSpace: 'nowrap' }}
                                    onClick={() => navigate(`/training/survey/${record.project_code}/edit/${record.id}`)}
                                >
                                    ✏️ EDIT
                                </button>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="glass" style={{ padding: '60px', textAlign: 'center' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '15px' }}>📚</div>
                        <p style={{ color: 'var(--text-secondary)' }}>No training records found.</p>
                    </div>
                )}
            </div>
        </div>
    )
}

export default TrainingHistory
