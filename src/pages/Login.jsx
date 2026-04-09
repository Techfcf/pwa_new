import React, { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router-dom'

const Login = () => {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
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
        <div className="app-container" style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'radial-gradient(circle at top right, rgba(0, 230, 118, 0.05), transparent 40%), radial-gradient(circle at bottom left, rgba(0, 230, 118, 0.05), transparent 40%)'
        }}>
            <div className="glass animate-slide-up" style={{
                width: '100%',
                maxWidth: '400px',
                padding: '40px',
                textAlign: 'center',
                boxShadow: '0 20px 50px rgba(0,0,0,0.3)',
                border: '1px solid rgba(255,255,255,0.1)'
            }}>
                <div style={{ marginBottom: '40px' }}>
                    <div style={{
                        width: '70px',
                        height: '70px',
                        background: 'var(--accent-gradient)',
                        borderRadius: '20px',
                        margin: '0 auto 20px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 10px 20px rgba(0, 230, 118, 0.3)'
                    }}>
                        <svg width="35" height="35" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"></path></svg>
                    </div>
<<<<<<< HEAD
                    <h1 className="logo-text" style={{ fontSize: '2.2rem', marginBottom: '8px', letterSpacing: '2px' }}>FIT SURVEY</h1>
                    
=======
                    <h1 className="logo-text" style={{ fontSize: '2.2rem', marginBottom: '8px', letterSpacing: '2px' }}>FIT Climate SURVEY</h1>

>>>>>>> 73b660d (feat: implement mandatory alerts, gender fix, and GPS relaxation across modules)
                </div>

                {error && (
                    <div className="animate-slide-up" style={{
                        background: 'rgba(231, 76, 60, 0.1)',
                        color: '#ff6b6b',
                        padding: '12px',
                        borderRadius: '12px',
                        marginBottom: '25px',
                        border: '1px solid rgba(231, 76, 60, 0.2)',
                        fontSize: '0.85rem'
                    }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} style={{ textAlign: 'left' }}>
                    <div style={{ marginBottom: '25px' }}>
                        <label style={{ display: 'block', marginBottom: '10px', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '1px' }}>Email or ID</label>
                        <input
                            className="beast-input"
                            type="text"
                            placeholder="username@fcfindia.in"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            style={{ padding: '15px' }}
                        />
                    </div>
                    <div style={{ marginBottom: '35px' }}>
                        <label style={{ display: 'block', marginBottom: '10px', color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '1px' }}>Password</label>
                        <div style={{ position: 'relative' }}>
                            <input
                                className="beast-input"
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                style={{ padding: '15px', paddingRight: '50px' }}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                style={{
                                    position: 'absolute',
                                    right: '15px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'none',
                                    border: 'none',
                                    color: 'var(--text-secondary)',
                                    cursor: 'pointer',
                                    padding: '5px'
                                }}
                            >
                                {showPassword ? (
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                ) : (
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                )}
                            </button>
                        </div>
                    </div>
                    <button
                        type="submit"
                        className="beast-btn"
                        style={{
                            width: '100%',
                            padding: '16px',
                            fontSize: '1rem',
                            letterSpacing: '1px',
                            boxShadow: '0 10px 20px rgba(0, 230, 118, 0.2)'
                        }}
                        disabled={loading}
                    >
                        {loading ? (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                                <div className="spinner" style={{ width: '18px', height: '18px', border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
                                Login...
                            </div>
                        ) : 'LOGIN'}
                    </button>
                </form>

                <p style={{ marginTop: '40px', fontSize: '0.8rem', color: 'var(--text-tertiary)', letterSpacing: '1px' }}>
<<<<<<< HEAD
                    &copy; 2026 FIT Climate• 
=======
                    &copy; 2026 FitClimate INDIA •
>>>>>>> 73b660d (feat: implement mandatory alerts, gender fix, and GPS relaxation across modules)
                </p>
            </div>

            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
        </div>
    )
}

export default Login
