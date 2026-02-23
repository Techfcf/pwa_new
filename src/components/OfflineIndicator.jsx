import React, { useState, useEffect } from 'react'
import { isOnline, getPendingCount, syncPendingSubmissions } from '../utils/offlineQueue'

const OfflineIndicator = () => {
    const [online, setOnline] = useState(navigator.onLine)
    const [pendingCount, setPendingCount] = useState(0)
    const [syncing, setSyncing] = useState(false)

    useEffect(() => {
        const checkAndSync = async () => {
            const isNowOnline = navigator.onLine
            setOnline(isNowOnline)

            const count = await getPendingCount()
            setPendingCount(count)

            if (isNowOnline && count > 0 && !syncing) {
                console.log('🔄 Triggering sync check...')
                setSyncing(true)
                try {
                    const result = await syncPendingSubmissions()
                    console.log('Sync result:', result)
                    const finalCount = await getPendingCount()
                    setPendingCount(finalCount)
                } catch (e) {
                    console.error('Sync error in indicator:', e)
                } finally {
                    setSyncing(false)
                }
            }
        }

        // Initial check
        checkAndSync()

        // Sync every 10 seconds if online
        const interval = setInterval(checkAndSync, 10000)

        window.addEventListener('online', checkAndSync)
        window.addEventListener('offline', () => setOnline(false))

        return () => {
            clearInterval(interval)
            window.removeEventListener('online', checkAndSync)
        }
    }, [syncing])

    if (online && pendingCount === 0) return null

    return (
        <div
            style={{
                position: 'fixed',
                bottom: '20px',
                right: '20px',
                zIndex: 1000,
                background: online ? 'rgba(0, 230, 118, 0.15)' : 'rgba(255, 107, 107, 0.15)',
                border: `1px solid ${online ? 'var(--primary)' : '#ff6b6b'}`,
                borderRadius: 'var(--radius-md)',
                padding: '12px 16px',
                backdropFilter: 'blur(10px)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: '0.85rem',
                color: 'white',
                boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
            }}
        >
            <div style={{
                width: online && syncing ? '12px' : '8px',
                height: online && syncing ? '12px' : '8px',
                borderRadius: '50%',
                background: online ? 'var(--primary)' : '#ff6b6b',
                animation: online ? (syncing ? 'pulse 1s infinite' : 'none') : 'pulse 2s infinite',
                border: syncing ? '2px solid white' : 'none'
            }} />

            <div>
                {online ? (
                    pendingCount > 0 ? (
                        <span style={{ fontWeight: '500' }}>
                            {syncing ? '🔄 Auto-syncing...' : `📤 ${pendingCount} pending submission(s)`}
                        </span>
                    ) : (
                        <span style={{ color: 'var(--primary)' }}>✅ All data synced</span>
                    )
                ) : (
                    <span style={{ color: '#ff6b6b' }}>📶 Offline Mode</span>
                )}
            </div>
        </div>
    )
}

export default OfflineIndicator
