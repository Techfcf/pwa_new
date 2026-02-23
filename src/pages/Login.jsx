import React, { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

const Login = () => {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)
    const { login } = useAuth()
    const navigate = useNavigate()

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setLoading(true)

        const result = await login(email, password)
        if (result.success) {
            navigate('/')
        } else {
            setError(result.message)
        }
        setLoading(false)
    }

    return (
        <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="glass animate-slide-up" style={{ width: '100%', padding: '40px', textAlign: 'center' }}>
                <div style={{ marginBottom: '30px' }}>
                    <h1 className="logo-text" style={{ fontSize: '2.5rem', marginBottom: '10px' }}>FIT SURVEY</h1>
                   
                </div>

                {error && (
                    <div className="animate-slide-up" style={{ background: 'rgba(231, 76, 60, 0.1)', color: '#ff6b6b', padding: '12px', borderRadius: 'var(--radius-md)', marginBottom: '20px', border: '1px solid rgba(231, 76, 60, 0.2)' }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ textAlign: 'left' }}>
                    <div style={{ marginBottom: '20px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Email or ID</label>
                        <input
                            className="beast-input"
                            type="text"
                            placeholder="admin@fcfindia.in"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>
                    <div style={{ marginBottom: '30px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Password</label>
                        <input
                            className="beast-input"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        className="beast-btn"
                        style={{ width: '100%' }}
                        disabled={loading}
                    >
                        {loading ? 'Login...' : 'Login'}
                    </button>
                </form>

                <p style={{ marginTop: '30px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    &copy; 2026 FCF INDIA
                </p>
            </div>
        </div>
    )
}

export default Login
