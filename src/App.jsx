import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import SurveyForm from './pages/SurveyForm'
import History from './pages/History'
import ModuleSelection from './pages/ModuleSelection'
import LandParcelForm from './pages/LandParcelForm'
import LandDashboard from './pages/LandDashboard'
import LandHistory from './pages/LandHistory'
import MonitoringDashboard from './pages/MonitoringDashboard'
import MonitoringHistory from './pages/MonitoringHistory'
import MonitoringSurveyForm from './pages/MonitoringSurveyForm'
import TrainingDashboard from './pages/TrainingDashboard'
import TrainingForm from './pages/TrainingForm'
import TrainingHistory from './pages/TrainingHistory'
import GeoPhotoPage from './pages/GeoPhotoPage'
import { AuthProvider, useAuth } from './context/AuthContext'
import { preCacheAllLocationData, isLocationDataCached } from './utils/preCacheLocations'
import { syncPendingSubmissions } from './utils/offlineQueue'
import api from './services/api'

const BackgroundFetcher = () => {
    const { user } = useAuth()
    const [isFetching, setIsFetching] = React.useState(false)

    React.useEffect(() => {
        if (user) {
            // 1. Silent Location Caching
            const checkAndFetch = async () => {
                if (isFetching) return
                const isCached = await isLocationDataCached()
                if (!isCached) {
                    console.log('🌐 Starting silent background caching...')
                    setIsFetching(true)
                    try {
                        await preCacheAllLocationData()
                        console.log('✅ Background caching complete!')
                    } catch (e) {
                        console.warn('Background caching failed:', e)
                    } finally {
                        setIsFetching(false)
                    }
                }
            }
            checkAndFetch()

            // Trigger immediate sync on boot if online
            if (navigator.onLine) {
                syncPendingSubmissions().then(result => {
                    if (result && result.synced > 0) console.log(`✅ Boot sync: ${result.synced} forms sent.`)
                }).catch(e => {})
            }

            // 2. Periodic Auto-Sync (Every 30 seconds)
            const syncInterval = setInterval(async () => {
                if (navigator.onLine) {
                    try {
                        const result = await syncPendingSubmissions()
                        if (result.synced > 0) {
                            console.log(`✅ Background sync: ${result.synced} forms sent.`)
                        }
                    } catch (e) { }
                }
            }, 30000)

            return () => clearInterval(syncInterval)
        }
    }, [user])

    return null
}

const ProtectedRoute = ({ children }) => {
    const { user, loading } = useAuth()
    if (loading) return <div>Loading...</div>
    if (!user) return <Navigate to="/login" />
    return (
        <>
            <BackgroundFetcher />
            {children}
        </>
    )
}

function App() {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route
                        path="/"
                        element={
                            <ProtectedRoute>
                                <ModuleSelection />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/crp/dashboard"
                        element={
                            <ProtectedRoute>
                                <Dashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/crp/survey/:projectCode"
                        element={
                            <ProtectedRoute>
                                <SurveyForm />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/crp/survey/:projectCode/edit/:id"
                        element={
                            <ProtectedRoute>
                                <SurveyForm />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/history"
                        element={
                            <ProtectedRoute>
                                <History />
                            </ProtectedRoute>
                        }
                    />

                    {/* MODULE 3 ROUTES */}
                    <Route
                        path="/land/dashboard"
                        element={
                            <ProtectedRoute>
                                <LandDashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/land/survey/:projectCode"
                        element={
                            <ProtectedRoute>
                                <LandParcelForm />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/land/history"
                        element={
                            <ProtectedRoute>
                                <LandHistory />
                            </ProtectedRoute>
                        }
                    />
                    {/* MODULE 2 ROUTES (MONITORING) */}
                    <Route
                        path="/monitoring/dashboard"
                        element={
                            <ProtectedRoute>
                                <MonitoringDashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/monitoring/survey/:projectCode"
                        element={
                            <ProtectedRoute>
                                <MonitoringSurveyForm />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/monitoring/history"
                        element={
                            <ProtectedRoute>
                                <MonitoringHistory />
                            </ProtectedRoute>
                        }
                    />

                    {/* TRAINING MODULE ROUTES */}
                    <Route
                        path="/training/dashboard"
                        element={
                            <ProtectedRoute>
                                <TrainingDashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/training/survey/:projectCode"
                        element={
                            <ProtectedRoute>
                                <TrainingForm />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/training/survey/:projectCode/edit/:id"
                        element={
                            <ProtectedRoute>
                                <TrainingForm />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/training/history"
                        element={
                            <ProtectedRoute>
                                <TrainingHistory />
                            </ProtectedRoute>
                        }
                    />

                    {/* GEO-TAGGED PHOTOS MODULE */}
                    <Route
                        path="/geo-photos"
                        element={
                            <ProtectedRoute>
                                <GeoPhotoPage />
                            </ProtectedRoute>
                        }
                    />

                    <Route path="*" element={<Navigate to="/" />} />
                </Routes>
            </Router>
        </AuthProvider>
    )
}

export default App
