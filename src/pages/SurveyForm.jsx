import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { saveDraft, getDrafts, deleteDraft, getCachedData, cacheData } from '../utils/indexedDB'
import { addToQueue, isOnline, syncPendingSubmissions } from '../utils/offlineQueue'
import * as locationCache from '../utils/locationCache'
import { useAuth } from '../context/AuthContext'
import { compressImage } from '../utils/imageCompressor'
import { getHighAccuracyGPS } from '../utils/gpsHelper'

const SurveyForm = () => {
    const { projectCode, id } = useParams()
    const navigate = useNavigate()
    const { user } = useAuth()
    const isEdit = !!id
    const isAdminOrManager = user?.role === 'admin' || user?.role === 'project_manager'

    // RBAC: Ensure CRP only accesses their assigned project
    useEffect(() => {
        if (user && user.role === 'crp' && user.project_code && projectCode !== user.project_code) {
            console.warn(`Access Denied: User project ${user.project_code} does not match requested ${projectCode}`)
            navigate('/crp/dashboard')
        }
    }, [user, projectCode, navigate])

    const [loading, setLoading] = useState(false)
    const [fetching, setFetching] = useState(isEdit)
    const [submitted, setSubmitted] = useState(false)
    const [step, setStep] = useState(1)
    const [errors, setErrors] = useState({})
    const [draftSaved, setDraftSaved] = useState(false)
    const [online, setOnline] = useState(navigator.onLine)

    // Location States
    const [states, setStates] = useState([])
    const [districts, setDistricts] = useState([])
    const [blocks, setBlocks] = useState([])
    const [panchayats, setPanchayats] = useState([])
    const [villages, setVillages] = useState([])
    const [facilitators, setFacilitators] = useState([])
    const [locationStatus, setLocationStatus] = useState('Idle') // Idle, Fetching, Captured, Error

    // Codes for cascading
    const [codes, setCodes] = useState({
        state: '',
        district: '',
        block: '',
        panchayat: '',
        village: ''
    })

    const [formData, setFormData] = useState({
        project_code: projectCode,
        facilitator_name: '',
        state: '',
        district: '',
        block: '',
        gram_panchayat: '',
        village: '',
        gender: 'Mixed',
        meeting_date: new Date().toISOString().split('T')[0],
        no_of_male: 0,
        no_of_female: 0,
        latitude: '',
        longitude: ''
    })

    // State to toggle between Dropdown and Manual Entry
    const [manualEntry, setManualEntry] = useState({
        district: false,
        block: false,
        gram_panchayat: false,
        village: false
    })

    const [files, setFiles] = useState({
        attendanceSheet: null,
        fcfBanner: null,
        groupPhoto: null
    })

    // Previews for review step
    const [previews, setPreviews] = useState({
        attendanceSheet: null,
        fcfBanner: null,
        groupPhoto: null
    })

    // 1. Fetch States (with cache)
    useEffect(() => {
        const loadStates = async () => {
            try {
                const result = await locationCache.fetchStates(() => api.getStates(projectCode), projectCode)
                setStates(result.data.data || [])
                if (result.fromCache) console.log('Loaded states from cache (offline mode)')
                if (result.fromStatic) console.log('Loaded states from embedded Shristi data')
            } catch (err) {
                console.error("Failed to load states:", err)
            }
        }
        loadStates()
    }, [projectCode])

    // 2. Fetch Districts (with cache)
    useEffect(() => {
        if (codes.state) {
            const loadDistricts = async () => {
                try {
                    const result = await locationCache.fetchDistricts(() => api.getDistricts(codes.state, projectCode), codes.state, projectCode)
                    setDistricts(result.data.data || [])
                    if (result.fromCache) console.log('Loaded districts from cache (offline mode)')
                    if (result.fromStatic) console.log('Loaded districts from embedded Shristi data')
                } catch (err) {
                    console.error("Failed to load districts:", err)
                }
            }
            loadDistricts()
        } else {
            setDistricts([])
        }
    }, [codes.state, projectCode])

    // 3. Fetch Blocks (with cache)
    useEffect(() => {
        if (codes.district) {
            const loadBlocks = async () => {
                try {
                    const result = await locationCache.fetchBlocks(() => api.getBlocks(codes.district, projectCode), codes.district, projectCode)
                    setBlocks(result.data.data || [])
                    if (result.fromCache) console.log('Loaded blocks from cache (offline mode)')
                    if (result.fromStatic) console.log('Loaded blocks from embedded Shristi data')
                } catch (err) {
                    console.error("Failed to load blocks:", err)
                }
            }
            loadBlocks()
        } else {
            setBlocks([])
        }
    }, [codes.district, projectCode])

    // 4. Fetch Panchayats (with cache)
    useEffect(() => {
        if (codes.block) {
            const loadPanchayats = async () => {
                try {
                    const result = await locationCache.fetchPanchayats(() => api.getPanchayats(codes.block, projectCode), codes.block, projectCode)
                    setPanchayats(result.data.data || [])
                    if (result.fromCache) console.log('Loaded panchayats from cache (offline mode)')
                    if (result.fromStatic) console.log('Loaded panchayats from embedded Shristi data')
                } catch (err) {
                    console.error("Failed to load panchayats:", err)
                }
            }
            loadPanchayats()
        } else {
            setPanchayats([])
        }
    }, [codes.block, projectCode])

    // 5. Fetch Villages (with cache) - Villages are fetched by BLOCK code and optionally GP name
    useEffect(() => {
        if (codes.block) {
            const loadVillages = async () => {
                try {
                    const result = await locationCache.fetchVillages(
                        () => api.getVillages(codes.block, projectCode, formData.gram_panchayat),
                        codes.block,
                        projectCode,
                        formData.gram_panchayat
                    )
                    setVillages(result.data.data || [])
                    if (result.fromCache) console.log('Loaded villages from cache (offline mode)')
                    if (result.fromStatic) console.log('Loaded villages from embedded Shristi data')
                } catch (err) {
                    console.error("Failed to load villages:", err)
                }
            }
            loadVillages()
        } else {
            setVillages([])
        }
    }, [codes.block, projectCode, formData.gram_panchayat])

    // 6. Fetch Facilitators and Cache with IndexedDB
    useEffect(() => {
        if (projectCode) {
            const loadFacilitators = async () => {
                try {
                    // Try cache first
                    const cached = await getCachedData(`facilitators_${projectCode}`)
                    if (cached) {
                        setFacilitators(cached)
                        console.log('Loaded facilitators from cache')
                    }

                    // Fetch fresh data if online
                    if (navigator.onLine) {
                        const res = await api.getFacilitators(projectCode)
                        const data = res.data.facilitators || []
                        setFacilitators(data)
                        await cacheData(`facilitators_${projectCode}`, data)
                    }
                } catch (err) {
                    console.error('Failed to load facilitators:', err)
                }
            }
            loadFacilitators()
        }
    }, [projectCode])
    useEffect(() => {
        if (isEdit) {
            const fetchDetails = async () => {
                try {
                    const response = await api.getMeetingDetails(id)
                    if (response.data.success) {
                        const m = response.data.meeting
                        setFormData({
                            project_code: m.project_code || m.projectCode || '',
                            facilitator_name: m.facilitator_name || m.facilitatorName || '',
                            state: m.state || '',
                            district: m.district || '',
                            block: m.block || '',
                            gram_panchayat: m.gram_panchayat || m.gramPanchayat || '',
                            village: m.village || '',
                            gender: m.gender || 'Mixed',
                            meeting_date: (m.meeting_date || m.meetingDate) ? (m.meeting_date || m.meetingDate).split('T')[0] : '',
                            no_of_male: m.no_of_male ?? m.noOfMale ?? 0,
                            no_of_female: m.no_of_female ?? m.noOfFemale ?? 0,
                            latitude: m.latitude || '',
                            longitude: m.longitude || ''
                        })
                        // Initial code reset will be handled by re-hydration effects below
                    }
                } catch (error) {
                    console.error('Error fetching meeting details:', error)
                } finally {
                    setFetching(false)
                }
            }
            fetchDetails()
        }
    }, [id, isEdit])

    // Re-hydration logic for Edit mode (Mapping Names back to IDs)
    useEffect(() => {
        if (isEdit && states.length > 0 && formData.state && !codes.state) {
            const found = states.find(s => s.name === formData.state)
            if (found) setCodes(prev => ({ ...prev, state: found.id }))
        }
    }, [isEdit, states, formData.state])

    useEffect(() => {
        if (isEdit && districts.length > 0 && formData.district && !codes.district) {
            const found = districts.find(d => d.name === formData.district)
            if (found) setCodes(prev => ({ ...prev, district: found.id }))
        }
    }, [isEdit, districts, formData.district])

    useEffect(() => {
        if (isEdit && blocks.length > 0 && formData.block && !codes.block) {
            const found = blocks.find(b => b.name === formData.block)
            if (found) setCodes(prev => ({ ...prev, block: found.id }))
        }
    }, [isEdit, blocks, formData.block])

    useEffect(() => {
        if (isEdit && panchayats.length > 0 && formData.gram_panchayat && !codes.panchayat) {
            const found = panchayats.find(p => p.name === formData.gram_panchayat)
            if (found) setCodes(prev => ({ ...prev, panchayat: found.id }))
        }
    }, [isEdit, panchayats, formData.gram_panchayat])

    useEffect(() => {
        if (isEdit && villages.length > 0 && formData.village && !codes.village) {
            const found = villages.find(v => v.name === formData.village)
            if (found) setCodes(prev => ({ ...prev, village: found.id }))
        }
    }, [isEdit, villages, formData.village])

    // Monitor online/offline status
    useEffect(() => {
        const handleOnline = () => setOnline(true)
        const handleOffline = () => setOnline(false)

        window.addEventListener('online', handleOnline)
        window.addEventListener('offline', handleOffline)

        return () => {
            window.removeEventListener('online', handleOnline)
            window.removeEventListener('offline', handleOffline)
        }
    }, [])

    // Auto-save draft every 30 seconds
    useEffect(() => {
        if (isEdit) return // Don't auto-save in edit mode

        const autoSave = async () => {
            try {
                await saveDraft({
                    projectCode,
                    formData,
                    files: {
                        attendanceSheet: files.attendanceSheet?.name,
                        fcfBanner: files.fcfBanner?.name,
                        groupPhoto: files.groupPhoto?.name
                    },
                    savedAt: new Date().toISOString()
                })
                setDraftSaved(true)
                setTimeout(() => setDraftSaved(false), 2000)
            } catch (error) {
                console.error('Failed to save draft:', error)
            }
        }

        const interval = setInterval(autoSave, 30000) // 30 seconds
        return () => clearInterval(interval)
    }, [formData, files, projectCode, isEdit])

    const handleLocationChange = (e) => {
        const { name, value } = e.target
        const selectedOption = e.target.options[e.target.selectedIndex]
        const text = selectedOption.text

        if (name === 'state') {
            setCodes({ state: value, district: '', block: '', panchayat: '', village: '' })
            setFormData(prev => ({ ...prev, state: text, district: '', block: '', gram_panchayat: '', village: '' }))
        } else if (name === 'district') {
            setCodes(prev => ({ ...prev, district: value, block: '', panchayat: '', village: '' }))
            setFormData(prev => ({ ...prev, district: text, block: '', gram_panchayat: '', village: '' }))
        } else if (name === 'block') {
            setCodes(prev => ({ ...prev, block: value, panchayat: '', village: '' }))
            setFormData(prev => ({ ...prev, block: text, gram_panchayat: '', village: '' }))
        } else if (name === 'gram_panchayat') {
            setCodes(prev => ({ ...prev, panchayat: value, village: '' }))
            setFormData(prev => ({ ...prev, gram_panchayat: text, village: '' }))
        } else if (name === 'village') {
            setCodes(prev => ({ ...prev, village: value }))
            setFormData(prev => ({ ...prev, village: text }))
        }
    }

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData(prev => ({ ...prev, [name]: value }))
    }

    const validateStep = (currentStep) => {
        const newErrors = {}
        if (currentStep === 1) {
            if (!formData.facilitator_name) newErrors.facilitator_name = 'Required'
            if (!formData.gender) newErrors.gender = 'Required'
            if (!formData.meeting_date) newErrors.meeting_date = 'Required'
            if (!codes.state && !formData.state) newErrors.state = 'Required'
            if (!codes.district && !formData.district) newErrors.district = 'Required'
        } else if (currentStep === 2) {
            if (!codes.block && !formData.block) newErrors.block = 'Required'
            if (!codes.panchayat && !formData.gram_panchayat) newErrors.gram_panchayat = 'Required'
            if (!codes.village && !formData.village) newErrors.village = 'Required'
        } else if (currentStep === 3) {
            if (!formData.no_of_male && formData.no_of_male !== 0) newErrors.no_of_male = 'Required'
            if (!formData.no_of_female && formData.no_of_female !== 0) newErrors.no_of_female = 'Required'
            if (!files.attendanceSheet && !isEdit) newErrors.attendanceSheet = 'Required'
            if (!files.fcfBanner && !isEdit) newErrors.fcfBanner = 'Required'
            if (!files.groupPhoto && !isEdit) newErrors.groupPhoto = 'Required'
        }
        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const handleNext = () => {
        if (validateStep(step)) {
            setStep(prev => prev + 1)
        } else {
            alert("Please fill all required fields before proceeding.")
        }
    }

    const handleGetLocation = async () => {
        setLocationStatus('Fetching')
        try {
            const pos = await getHighAccuracyGPS(5, 15000)
            const lat = pos.coords.latitude.toFixed(8)
            const lng = pos.coords.longitude.toFixed(8)
            setFormData(prev => ({
                ...prev,
                latitude: lat,
                longitude: lng
            }))
            setLocationStatus('Captured')
        } catch (error) {
            console.error("Error getting location:", error)
            setLocationStatus('Error')
            alert(`Error: ${error.message}. Please enable location permissions.`)
        }
    }

    const handleFileChange = async (e) => {
        const { name, files: selectedFiles } = e.target
        const file = selectedFiles[0]
        if (file) {
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
            if (!allowedTypes.includes(file.type)) {
                alert('Only JPEG, JPG, PNG, and PDF files are allowed')
                e.target.value = ''
                return
            }

            let finalFile = file
            if (file.type.startsWith('image/')) {
                finalFile = await compressImage(file)
            }

            setFiles(prev => ({ ...prev, [name]: finalFile }))

            // For PDFs, we can't show a preview of the content easily, so we show an icon
            if (file.type === 'application/pdf') {
                setPreviews(prev => ({ ...prev, [name]: 'https://cdn-icons-png.flaticon.com/512/337/337946.png' }))
            } else {
                setPreviews(prev => ({ ...prev, [name]: URL.createObjectURL(finalFile) }))
            }
        }
    }

    const [isSubmitting, setIsSubmitting] = useState(false)
    const handleSubmit = async (e) => {
        if (e) e.preventDefault()
        if (isSubmitting) return

        setIsSubmitting(true)
        setLoading(true)

        const data = new FormData()
        const finalData = {
            ...formData,
            no_of_male: parseInt(formData.no_of_male) || 0,
            no_of_female: parseInt(formData.no_of_female) || 0,
            submitted_by: user?.email || 'anonymous'
        }
        Object.keys(finalData).forEach(key => data.append(key, finalData[key]))
        Object.keys(files).forEach(key => {
            if (files[key]) data.append(key, files[key])
        })

        try {
            // CASE 1: OFFLINE (Explicitly)
            if (!online) {
                const queueData = {
                    isEdit: isEdit,
                    meetingId: id,
                    formData: finalData,
                    files: {
                        attendanceSheet: files.attendanceSheet || null,
                        fcfBanner: files.fcfBanner || null,
                        groupPhoto: files.groupPhoto || null
                    }
                }

                const result = await addToQueue(queueData)
                if (result.success) {
                    // Trigger an immediate sync attempt in the background
                    syncPendingSubmissions().catch(e => console.warn('Sync attempt failed:', e))

                    setSubmitted(true)
                    setTimeout(() => navigate('/crp/dashboard'), 2000)
                } else {
                    alert('Failed to queue: ' + result.error)
                    setIsSubmitting(false)
                }
                setLoading(false)
                return
            }

            // CASE 2: ONLINE
            const response = isEdit
                ? await api.updateMeeting(id, data)
                : await api.submitMeeting(data)

            if (response.data.success) {
                setSubmitted(true)
                setTimeout(() => navigate('/crp/dashboard'), 2000)
            } else {
                throw new Error(response.data.message || 'Submission failed')
            }
        } catch (error) {
            console.error('Submission Error:', error)

            // FALLBACK: If online attempt failed due to network, try queuing!
            const isNetworkError = !error.response || error.message === 'Network Error' || error.code === 'ERR_NETWORK'
            if (isNetworkError) {
                console.log('Online submission failed (Network). Falling back to offline queue...')
                const queueData = {
                    isEdit: isEdit,
                    meetingId: id,
                    formData: finalData,
                    files: {
                        attendanceSheet: files.attendanceSheet || null,
                        fcfBanner: files.fcfBanner || null,
                        groupPhoto: files.groupPhoto || null
                    }
                }
                const result = await addToQueue(queueData)
                if (result.success) {
                    alert('📡 Connection Flaky: Form saved to Offline Queue! It will sync automatically soon.')
                    setSubmitted(true)
                    setTimeout(() => navigate('/crp/dashboard'), 2000)
                    return
                }
            }

            alert('Error saving survey: ' + (error.response?.data?.message || error.message))
            setIsSubmitting(false)
        } finally {
            setLoading(false)
        }
    }

    const SummaryItem = ({ label, value }) => (
        <div style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '20px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>{label}</span>
            <span style={{ color: 'white', fontWeight: '500', textAlign: 'right', fontSize: '0.9rem' }}>{value || 'N/A'}</span>
        </div>
    )

    const ReviewImage = ({ label, src }) => (
        <div style={{ marginBottom: '15px' }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '8px' }}>{label}</p>
            {src ? (
                <div style={{ width: '100%', height: '150px', borderRadius: '12px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.02)' }}>
                    {src.includes('pdf') || src.includes('flaticon.com') ? (
                        <div style={{ textAlign: 'center' }}>
                            <span style={{ fontSize: '2rem' }}>📄</span>
                            <p style={{ fontSize: '0.7rem', color: 'var(--primary)', marginTop: '5px' }}>PDF Document</p>
                        </div>
                    ) : (
                        <img src={src} alt={label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                </div>
            ) : (
                <div style={{ width: '100%', height: '150px', borderRadius: '12px', background: 'rgba(255,255,255,0.03)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed rgba(255,255,255,0.1)' }}>
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>No new photo selected</span>
                </div>
            )}
        </div>
    )

    if (fetching) return (
        <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="logo-text">LOADING DATA...</div>
        </div>
    )

    if (submitted) {
        return (
            <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="glass animate-slide-up" style={{ padding: '60px', textAlign: 'center', width: '100%' }}>
                    <div style={{ fontSize: '5rem', color: 'var(--primary)', marginBottom: '20px' }}>⚡</div>
                    <h2 className="logo-text">MISSION UPDATED</h2>
                    <p style={{ color: 'var(--text-secondary)' }}>Returning to dashboard...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="app-container">
            {loading && (
                <div className="loading-overlay">
                    <div className="loading-spinner"></div>
                    <p>Processing Submission...</p>
                    <small>Please wait, do not close the app.</small>
                </div>
            )}
            <header className="header-beast animate-slide-up">
                <button type="button" onClick={() => navigate('/crp/dashboard')} className="glass" style={{ padding: '10px', color: 'white', cursor: 'pointer' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem' }}>{isEdit ? 'EDIT SURVEY' : 'NEW SURVEY'}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        {!online && '🔴 Offline Mode • '}
                        {draftSaved && '💾 Draft Saved • '}
                        Step {step} of 4
                    </p>
                </div>
            </header>

            <div className="glass animate-slide-up" style={{ padding: '25px', marginBottom: '80px' }}>
                {step === 1 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: 'var(--primary)' }}>LOCATION DATA</h3>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.facilitator_name ? '#ff6b6b' : 'inherit' }}>CRP Name</label>
                            <select
                                className={`beast-input ${errors.facilitator_name ? 'input-error' : ''}`}
                                name="facilitator_name"
                                value={formData.facilitator_name}
                                onChange={(e) => {
                                    handleChange(e)
                                    setErrors(prev => ({ ...prev, facilitator_name: '' }))
                                }}
                                style={errors.facilitator_name ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                            >
                                <option value="">Select CRP</option>
                                {facilitators.map(f => (
                                    <option key={f.id || f.name} value={f.name}>{f.name}</option>
                                ))}
                                {facilitators.length === 0 && !loading && (
                                    <option value="" disabled>No CRP found for this project</option>
                                )}
                            </select>
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.gender ? '#ff6b6b' : 'inherit' }}>Gender Selection</label>
                            <select
                                className={`beast-input ${errors.gender ? 'input-error' : ''}`}
                                name="gender"
                                value={formData.gender}
                                onChange={(e) => {
                                    handleChange(e)
                                    setErrors(prev => ({ ...prev, gender: '' }))
                                }}
                                style={errors.gender ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                required
                            >
                                <option value="">Select Gender</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Mixed">Not show</option>
                            </select>
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.meeting_date ? '#ff6b6b' : 'inherit' }}>Meeting Date</label>
                            <input
                                type="date"
                                className={`beast-input ${errors.meeting_date ? 'input-error' : ''}`}
                                name="meeting_date"
                                value={formData.meeting_date}
                                onChange={(e) => {
                                    handleChange(e)
                                    setErrors(prev => ({ ...prev, meeting_date: '' }))
                                }}
                                style={errors.meeting_date ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                required
                            />
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.state ? '#ff6b6b' : 'inherit' }}>State</label>
                            <select
                                className={`beast-input ${errors.state ? 'input-error' : ''}`}
                                name="state"
                                value={codes.state}
                                onChange={(e) => {
                                    handleLocationChange(e)
                                    setErrors(prev => ({ ...prev, state: '' }))
                                }}
                                style={errors.state ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                            >
                                <option value="">Select State</option>
                                {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                <label style={{ margin: 0, color: errors.district ? '#ff6b6b' : 'inherit' }}>District</label>
                                <span
                                    onClick={() => {
                                        setManualEntry(prev => ({ ...prev, district: !prev.district }))
                                        setCodes(prev => ({ ...prev, district: '', block: '', panchayat: '', village: '' }))
                                        setFormData(prev => ({ ...prev, district: '', block: '', gram_panchayat: '', village: '' }))
                                    }}
                                    style={{ fontSize: '0.75rem', color: 'var(--primary)', cursor: 'pointer', fontWeight: '500' }}
                                >
                                    {manualEntry.district ? '📋 Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.district ? (
                                <input
                                    className={`beast-input ${errors.district ? 'input-error' : ''}`}
                                    name="district"
                                    value={formData.district}
                                    placeholder="Type District Name"
                                    onChange={(e) => {
                                        handleChange(e)
                                        setErrors(prev => ({ ...prev, district: '' }))
                                    }}
                                    style={errors.district ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                />
                            ) : (
                                <select
                                    className={`beast-input ${errors.district ? 'input-error' : ''}`}
                                    name="district"
                                    value={codes.district}
                                    disabled={!codes.state}
                                    onChange={(e) => {
                                        handleLocationChange(e)
                                        setErrors(prev => ({ ...prev, district: '' }))
                                    }}
                                    style={errors.district ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                >
                                    <option value="">Select District</option>
                                    {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            )}
                        </div>

                        <button className="beast-btn" style={{ width: '100%' }} onClick={handleNext}>Next Step</button>
                    </div>
                )}

                {step === 2 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: 'var(--primary)' }}>MAPPING DETAILS</h3>

                        {/* BLOCK / TALUKA */}
                        <div style={{ marginBottom: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                <label style={{ color: errors.block ? '#ff6b6b' : 'inherit' }}>Block / Taluka</label>
                                <span
                                    onClick={() => {
                                        setManualEntry(prev => ({ ...prev, block: !prev.block }))
                                        setCodes(prev => ({ ...prev, block: '', panchayat: '', village: '' }))
                                        setFormData(prev => ({ ...prev, block: '', gram_panchayat: '', village: '' }))
                                    }}
                                    style={{ fontSize: '0.8rem', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}
                                >
                                    {manualEntry.block ? '📋 Select from List' : '✍️ Type Manually'}
                                </span>
                            </div>
                            {manualEntry.block ? (
                                <input
                                    className={`beast-input ${errors.block ? 'input-error' : ''}`}
                                    placeholder="Type Block Name"
                                    name="block"
                                    value={formData.block}
                                    onChange={(e) => {
                                        handleChange(e)
                                        setErrors(prev => ({ ...prev, block: '' }))
                                    }}
                                    style={errors.block ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                />
                            ) : (
                                <select
                                    className={`beast-input ${errors.block ? 'input-error' : ''}`}
                                    name="block"
                                    value={codes.block}
                                    onChange={(e) => {
                                        handleLocationChange(e)
                                        setErrors(prev => ({ ...prev, block: '' }))
                                    }}
                                    style={errors.block ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                    disabled={!codes.district}
                                >
                                    <option value="">Select Block</option>
                                    {blocks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                            )}
                        </div>

                        {/* GRAM PANCHAYAT */}
                        <div style={{ marginBottom: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                <label style={{ color: errors.gram_panchayat ? '#ff6b6b' : 'inherit' }}>Gram Panchayat</label>
                                <span
                                    onClick={() => {
                                        setManualEntry(prev => ({ ...prev, gram_panchayat: !prev.gram_panchayat }))
                                        setCodes(prev => ({ ...prev, panchayat: '', village: '' }))
                                        setFormData(prev => ({ ...prev, gram_panchayat: '', village: '' }))
                                    }}
                                    style={{ fontSize: '0.8rem', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}
                                >
                                    {manualEntry.gram_panchayat ? '📋 Select from List' : '✍️ Type Manually'}
                                </span>
                            </div>
                            {manualEntry.gram_panchayat ? (
                                <input
                                    className={`beast-input ${errors.gram_panchayat ? 'input-error' : ''}`}
                                    placeholder="Type GP Name"
                                    name="gram_panchayat"
                                    value={formData.gram_panchayat}
                                    onChange={(e) => {
                                        handleChange(e)
                                        setErrors(prev => ({ ...prev, gram_panchayat: '' }))
                                    }}
                                    style={errors.gram_panchayat ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                />
                            ) : (
                                <select
                                    className={`beast-input ${errors.gram_panchayat ? 'input-error' : ''}`}
                                    name="gram_panchayat"
                                    value={codes.panchayat}
                                    onChange={(e) => {
                                        handleLocationChange(e)
                                        setErrors(prev => ({ ...prev, gram_panchayat: '' }))
                                    }}
                                    style={errors.gram_panchayat ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                    disabled={!codes.block && !manualEntry.block} // Enable if block is manual
                                >
                                    <option value="">Select Gram Panchayat</option>
                                    {panchayats.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            )}
                        </div>

                        {/* VILLAGE */}
                        <div style={{ marginBottom: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                <label style={{ color: errors.village ? '#ff6b6b' : 'inherit' }}>Village</label>
                                <span
                                    onClick={() => {
                                        setManualEntry(prev => ({ ...prev, village: !prev.village }))
                                        setCodes(prev => ({ ...prev, village: '' }))
                                        setFormData(prev => ({ ...prev, village: '' }))
                                    }}
                                    style={{ fontSize: '0.8rem', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline' }}
                                >
                                    {manualEntry.village ? '📋 Select from List' : '✍️ Type Manually'}
                                </span>
                            </div>
                            {manualEntry.village ? (
                                <input
                                    className={`beast-input ${errors.village ? 'input-error' : ''}`}
                                    placeholder="Type Village Name"
                                    name="village"
                                    value={formData.village}
                                    onChange={(e) => {
                                        handleChange(e)
                                        setErrors(prev => ({ ...prev, village: '' }))
                                    }}
                                    style={errors.village ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                />
                            ) : (
                                <select
                                    className={`beast-input ${errors.village ? 'input-error' : ''}`}
                                    name="village"
                                    value={codes.village}
                                    onChange={(e) => {
                                        handleLocationChange(e)
                                        setErrors(prev => ({ ...prev, village: '' }))
                                    }}
                                    style={errors.village ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                    disabled={(!codes.block && !manualEntry.block)}
                                >
                                    <option value="">Select Village</option>
                                    {villages.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                </select>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                            <button className="glass" style={{ flex: 1, padding: '12px', color: 'white', cursor: 'pointer' }} onClick={() => setStep(1)}>Back</button>
                            <button className="beast-btn" style={{ flex: 2 }} onClick={handleNext}>Next Step</button>
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: 'var(--primary)' }}>PARTICIPANTS & EVIDENCE</h3>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
                            <div>
                                <label style={{ color: errors.no_of_male ? '#ff6b6b' : 'inherit' }}>Male Count</label>
                                <input
                                    className={`beast-input ${errors.no_of_male ? 'input-error' : ''}`}
                                    type="number"
                                    name="no_of_male"
                                    value={formData.no_of_male}
                                    onChange={(e) => {
                                        handleChange(e)
                                        setErrors(prev => ({ ...prev, no_of_male: '' }))
                                    }}
                                    style={errors.no_of_male ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                />
                            </div>
                            <div>
                                <label style={{ color: errors.no_of_female ? '#ff6b6b' : 'inherit' }}>Female Count</label>
                                <input
                                    className={`beast-input ${errors.no_of_female ? 'input-error' : ''}`}
                                    type="number"
                                    name="no_of_female"
                                    value={formData.no_of_female}
                                    onChange={(e) => {
                                        handleChange(e)
                                        setErrors(prev => ({ ...prev, no_of_female: '' }))
                                    }}
                                    style={errors.no_of_female ? { borderColor: '#ff6b6b', boxShadow: '0 0 5px rgba(255,107,107,0.3)' } : {}}
                                />
                            </div>
                        </div>

                        {/* GPS Location Section */}
                        <div style={{ marginBottom: '25px', padding: '15px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                <label style={{ margin: 0, fontSize: '0.9rem' }}>GPS Coordinates</label>
                                <span style={{
                                    fontSize: '0.7rem',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                    background: locationStatus === 'Captured' ? 'rgba(0, 230, 118, 0.2)' : 'rgba(255,255,255,0.05)',
                                    color: locationStatus === 'Captured' ? '#00e676' : 'var(--text-secondary)'
                                }}>
                                    {locationStatus === 'Captured' ? '✓ CAPTURED' : locationStatus.toUpperCase()}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="glass"
                                style={{
                                    width: '100%',
                                    padding: '12px',
                                    marginBottom: '15px',
                                    color: 'var(--primary)',
                                    borderColor: 'rgba(0, 230, 118, 0.3)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                    fontWeight: '600',
                                    cursor: 'pointer'
                                }}
                                onClick={handleGetLocation}
                                disabled={locationStatus === 'Fetching'}
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
                                {locationStatus === 'Fetching' ? 'ACQUIRING SIGNAL...' : 'CAPTURE GPS LOCATION'}
                            </button>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <div className="glass" style={{ padding: '8px', fontSize: '0.75rem' }}>
                                    <div style={{ color: 'var(--text-secondary)', marginBottom: '2px', textAlign: 'center' }}>LATITUDE</div>
                                    <input
                                        type="number"
                                        step="any"
                                        min="-90"
                                        max="90"
                                        name="latitude"
                                        value={formData.latitude}
                                        onChange={handleChange}
                                        placeholder="Manual Lat"
                                        style={{ width: '100%', background: 'transparent', border: 'none', color: 'white', fontWeight: '600', textAlign: 'center', outline: 'none' }}
                                    />
                                </div>
                                <div className="glass" style={{ padding: '8px', fontSize: '0.75rem' }}>
                                    <div style={{ color: 'var(--text-secondary)', marginBottom: '2px', textAlign: 'center' }}>LONGITUDE</div>
                                    <input
                                        type="number"
                                        step="any"
                                        min="-180"
                                        max="180"
                                        name="longitude"
                                        value={formData.longitude}
                                        onChange={handleChange}
                                        placeholder="Manual Long"
                                        style={{ width: '100%', background: 'transparent', border: 'none', color: 'white', fontWeight: '600', textAlign: 'center', outline: 'none' }}
                                    />
                                </div>
                            </div>
                        </div>


                        <h3 style={{ marginBottom: '20px', marginTop: '30px', fontSize: '1.1rem', color: 'var(--primary)' }}>Documents Uploads (PHOTOS)</h3>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '20px', fontStyle: 'italic' }}>
                            Accepted Formats: <span style={{ color: 'var(--primary)' }}>JPEG, JPG, PNG, PDF</span> only
                        </p>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.attendanceSheet ? '#ff6b6b' : 'inherit' }}>
                                Attendance Sheet {isEdit && '(Leave blank to keep current)'}
                            </label>
                            <input
                                type="file"
                                className={`beast-input ${errors.attendanceSheet ? 'input-error' : ''}`}
                                name="attendanceSheet"
                                accept="image/jpeg,image/png,application/pdf"
                                onChange={(e) => {
                                    handleFileChange(e)
                                    setErrors(prev => ({ ...prev, attendanceSheet: '' }))
                                }}
                                required={!isEdit}
                                style={errors.attendanceSheet ? { borderColor: '#ff6b6b' } : {}}
                            />
                            {previews.attendanceSheet && (
                                <div className="file-preview-container" style={{ width: '120px', height: '120px', marginTop: '12px', border: '1px solid var(--primary)', borderRadius: '10px', overflow: 'hidden', position: 'relative' }}>
                                    {previews.attendanceSheet.includes('flaticon.com') ? (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.05)' }}>
                                            <span style={{ fontSize: '2rem' }}>📄</span>
                                            <span style={{ fontSize: '0.6rem', color: 'var(--primary)' }}>PDF Selected</span>
                                        </div>
                                    ) : (
                                        <img src={previews.attendanceSheet} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    )}
                                </div>
                            )}
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.fcfBanner ? '#ff6b6b' : 'inherit' }}>
                                FCF Banner Photo {isEdit && '(Leave blank to keep current)'}
                            </label>
                            <input
                                type="file"
                                className={`beast-input ${errors.fcfBanner ? 'input-error' : ''}`}
                                name="fcfBanner"
                                accept="image/jpeg,image/png,application/pdf"
                                onChange={(e) => {
                                    handleFileChange(e)
                                    setErrors(prev => ({ ...prev, fcfBanner: '' }))
                                }}
                                required={!isEdit}
                                style={errors.fcfBanner ? { borderColor: '#ff6b6b' } : {}}
                            />
                            {previews.fcfBanner && (
                                <div className="file-preview-container" style={{ width: '120px', height: '120px', marginTop: '12px', border: '1px solid var(--primary)', borderRadius: '10px', overflow: 'hidden', position: 'relative' }}>
                                    {previews.fcfBanner.includes('flaticon.com') ? (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.05)' }}>
                                            <span style={{ fontSize: '2rem' }}>📄</span>
                                            <span style={{ fontSize: '0.6rem', color: 'var(--primary)' }}>PDF Selected</span>
                                        </div>
                                    ) : (
                                        <img src={previews.fcfBanner} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    )}
                                </div>
                            )}
                        </div>

                        <div style={{ marginBottom: '30px' }}>
                            <label style={{ color: errors.groupPhoto ? '#ff6b6b' : 'inherit' }}>
                                Group Activity Photo {isEdit && '(Leave blank to keep current)'}
                            </label>
                            <input
                                type="file"
                                className={`beast-input ${errors.groupPhoto ? 'input-error' : ''}`}
                                name="groupPhoto"
                                accept="image/jpeg,image/png,application/pdf"
                                onChange={(e) => {
                                    handleFileChange(e)
                                    setErrors(prev => ({ ...prev, groupPhoto: '' }))
                                }}
                                required={!isEdit}
                                style={errors.groupPhoto ? { borderColor: '#ff6b6b' } : {}}
                            />
                            {previews.groupPhoto && (
                                <div className="file-preview-container" style={{ width: '120px', height: '120px', marginTop: '12px', border: '1px solid var(--primary)', borderRadius: '10px', overflow: 'hidden', position: 'relative' }}>
                                    {previews.groupPhoto.includes('flaticon.com') ? (
                                        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.05)' }}>
                                            <span style={{ fontSize: '2rem' }}>📄</span>
                                            <span style={{ fontSize: '0.6rem', color: 'var(--primary)' }}>PDF Selected</span>
                                        </div>
                                    ) : (
                                        <img src={previews.groupPhoto} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    )}
                                </div>
                            )}
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="glass" style={{ flex: 1, padding: '12px', color: 'white', cursor: 'pointer' }} onClick={() => {
                                setStep(2)
                                setErrors({})
                            }}>Back</button>
                            <button className="beast-btn" style={{ flex: 2 }} onClick={handleNext}>Review Mission</button>
                        </div>
                    </div>
                )}

                {step === 4 && (
                    <div className="fade-in">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <h3 style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>REVIEW SUMMARY</h3>
                            <span style={{ fontSize: '0.7rem', background: 'var(--primary)', padding: '4px 8px', borderRadius: '4px' }}>SCROLL TO VIEW ALL</span>
                        </div>

                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '15px' }}>Verify all info before final submission.</p>

                        <div style={{
                            background: 'rgba(255,255,255,0.02)',
                            borderRadius: '15px',
                            padding: '15px',
                            marginBottom: '30px',
                            maxHeight: '400px',
                            overflowY: 'auto',
                            border: '1px solid rgba(255,255,255,0.05)',
                            scrollbarWidth: 'thin',
                            scrollbarColor: 'var(--primary) transparent'
                        }}>
                            <h4 style={{ color: 'var(--primary)', fontSize: '0.85rem', marginBottom: '10px', borderLeft: '3px solid var(--primary)', paddingLeft: '8px' }}>GENERAL INFO</h4>
                            <SummaryItem label="Facilitator" value={formData.facilitator_name} />
                            <SummaryItem label="Project" value={formData.project_code} />
                            <SummaryItem label="Date" value={formData.meeting_date} />
                            <SummaryItem label="Gender" value={formData.gender} />

                            <h4 style={{ color: 'var(--primary)', fontSize: '0.85rem', marginTop: '20px', marginBottom: '10px', borderLeft: '3px solid var(--primary)', paddingLeft: '8px' }}>LOCATION HIERARCHY</h4>
                            <SummaryItem label="State" value={formData.state} />
                            <SummaryItem label="District" value={formData.district} />
                            <SummaryItem label="Block" value={formData.block} />
                            <SummaryItem label="Gram Panchayat" value={formData.gram_panchayat} />
                            <SummaryItem label="Village" value={formData.village} />

                            <h4 style={{ color: 'var(--primary)', fontSize: '0.85rem', marginTop: '20px', marginBottom: '10px', borderLeft: '3px solid var(--primary)', paddingLeft: '8px' }}>PARTICIPANTS</h4>
                            <SummaryItem label="Male Count" value={formData.no_of_male} />
                            <SummaryItem label="Female Count" value={formData.no_of_female} />
                            <SummaryItem label="Total" value={parseInt(formData.no_of_male) + parseInt(formData.no_of_female)} />
                            <SummaryItem label="Location" value={formData.latitude ? `${formData.latitude}, ${formData.longitude}` : 'Not Captured'} />

                            <h4 style={{ color: 'var(--primary)', fontSize: '0.85rem', marginTop: '20px', marginBottom: '15px', borderLeft: '3px solid var(--primary)', paddingLeft: '8px' }}>PHOTO PREVIEWS</h4>
                            <ReviewImage label="Attendance Sheet" src={previews.attendanceSheet} />
                            <ReviewImage label="FCF Banner" src={previews.fcfBanner} />
                            <ReviewImage label="Group Photo" src={previews.groupPhoto} />
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="glass" style={{ flex: 1, padding: '12px', color: 'white', cursor: 'pointer' }} onClick={() => setStep(3)}>Back to Edit</button>
                            <button className="beast-btn" style={{ flex: 2, background: 'var(--primary-glow)' }} onClick={handleSubmit} disabled={loading}>
                                {loading ? 'SAVING...' : (isEdit ? 'CONFIRM & UPDATE' : 'FINAL SUBMISSION')}
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Progress Bar */}
            <div style={{ position: 'fixed', bottom: '0', left: '0', width: '100%', height: '6px', background: 'var(--card-dark)' }}>
                <div style={{
                    height: '100%',
                    width: `${(step / 4) * 100}%`,
                    background: 'var(--accent-gradient)',
                    transition: 'width 0.4s ease',
                    boxShadow: '0 0 10px var(--primary-glow)'
                }}></div>
            </div>
        </div>
    )
}

export default SurveyForm
