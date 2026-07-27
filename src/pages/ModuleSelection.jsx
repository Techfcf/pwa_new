import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import HelpModal from '../components/HelpModal'

const ModuleSelection = () => {
    const navigate = useNavigate()
    const { user, logout } = useAuth()
    const [showHelp, setShowHelp] = useState(false)

    const modules = [
        {
            id: 'module1',
            title: 'FPIC Data',
            subtitle: 'Module 1',
            description: 'Capture FPIC and farmer basic registration data.',
            icon: '📊',
            path: '/crp/dashboard',
            color: 'var(--primary)'
        },
        {
            id: 'module2',
            title: 'Land Parcel Data',
            subtitle: 'Module 2',
            description: 'Track farmer land parcels, crop details and area mapping.',
            icon: '🗺️',
            path: '/land/dashboard',
            color: '#64ffda'
        },
        {
            id: 'module3',
            title: 'Monitoring Data',
            subtitle: 'Module 3',
            description: 'Conduct annual monitoring surveys for plantation sites.',
            icon: '📉',
            path: '/monitoring/dashboard',
            color: '#ffab40'
        },
        {
            id: 'module4',
            title: 'Training Module',
            subtitle: 'Module 4',
            description: 'Record training sessions, participants, and capacity building activities.',
            icon: '📚',
            path: '/training/dashboard',
            color: '#b388ff'
        },
        {
            id: 'module5',
            title: 'Geo-Tagged Photos',
            subtitle: 'Module 5',
            description: 'View geo-tagged surveillance photos with location mapping for all projects.',
            icon: '📸',
            path: '/geo-photos',
            color: '#38bdf8'
        }
    ]

    return (
        <div className="app-container">
            {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

            <header className="header-beast animate-slide-up" style={{ marginBottom: '40px', flexWrap: 'wrap', gap: '15px' }}>
                <div style={{ flex: '1 1 auto', minWidth: '200px' }}>
                    <h2 className="logo-text">FIT Climate PLATFORM</h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Welcome, {user?.email?.split('@')[0]}</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={() => setShowHelp(true)} className="glass" style={{ padding: '8px 12px', color: 'var(--primary)', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem', whiteSpace: 'nowrap', border: '1px solid var(--primary)' }}>
                        ❓ HELP
                    </button>
                    <button onClick={logout} className="glass" style={{ padding: '8px 12px', color: '#ff6b6b', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
                        LOGOUT
                    </button>
                </div>
            </header>

            <div className="animate-slide-up stagger-1" style={{ textAlign: 'center', marginBottom: '40px' }}>
                <h3 style={{ color: 'white', fontSize: '1.5rem', marginBottom: '10px' }}>Select Your Form Type</h3>
                <p style={{ color: 'var(--text-secondary)' }}>Choose a module to continue your data collection</p>
            </div>

            <div className="module-grid">
                {modules.map((mod, index) => (
                    <div
                        key={mod.id}
                        className={`beast-card animate-slide-up stagger-${index + 2}`}
                        style={{ cursor: 'pointer', border: `1px solid rgba(255,255,255,0.05)`, transition: 'all 0.3s ease' }}
                        onClick={() => navigate(mod.path)}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = mod.color
                            e.currentTarget.style.transform = 'translateY(-5px)'
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'
                            e.currentTarget.style.transform = 'translateY(0)'
                        }}
                    >
                        <div style={{ fontSize: '3rem', marginBottom: '20px' }}>{mod.icon}</div>
                        <div style={{ color: mod.color, fontSize: '0.75rem', fontWeight: 'bold', letterSpacing: '2px', marginBottom: '5px' }}>{mod.subtitle}</div>
                        <h4 style={{ color: 'white', fontSize: '1.4rem', marginBottom: '10px' }}>{mod.title}</h4>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: '1.5' }}>{mod.description}</p>

                        <div style={{ marginTop: '20px', display: 'flex', alignItems: 'center', gap: '10px', color: mod.color, fontWeight: 'bold', fontSize: '0.9rem' }}>
                            ENTER MODULE
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
                        </div>
                    </div>
                ))}
            </div>

            <p style={{ marginTop: '50px', textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                &copy; 2026 FIT Climate
            </p>
        </div>
    )
}

export default ModuleSelection
