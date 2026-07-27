import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import * as locationCache from '../utils/locationCache'
import { addToQueue, isOnline, syncPendingSubmissions } from '../utils/offlineQueue'
import { compressImage } from '../utils/imageCompressor'
import { getHighAccuracyGPS } from '../utils/gpsHelper'
import { getCachedData, cacheData } from '../utils/indexedDB'

const TRAINING_TYPES = [
    'Awareness',
    'Capacity Building',
    'Technical',
    'Exposure',
    'Refresher',
    'Orientation'
]

const TRAINING_THEMES = [
    'Biodiversity',
    'Risk Management',
    'SoP-Plantation',
    'Overview of project',
    'Foundation & Project Design',
    'Pest Control & Disease Management',
    'Training to community members on formation of new Farmers producer group (FPG)',
    'Training on Market Linkage & Value chain addition',
    'Local Stake holder consultation Meeting',
    'Training on data digital Monitoring, Reporting & Verification (dMRV)',
    'Training on Invasive Species Management & Control',
    'Gender',
    'Livelihood',
    'Soil & Water Conservation',
    'MIS'
]

const TrainingForm = () => {
    const { projectCode, id } = useParams()
    const navigate = useNavigate()
    const { user } = useAuth()
    const isEdit = !!id

    const [loading, setLoading] = useState(false)
    const [fetching, setFetching] = useState(isEdit)
    const [submitted, setSubmitted] = useState(false)
    const [step, setStep] = useState(1)
    const [errors, setErrors] = useState({})
    const [online, setOnline] = useState(navigator.onLine)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [locationStatus, setLocationStatus] = useState('Idle')
    const [facilitators, setFacilitators] = useState([])
    const [selectedThemes, setSelectedThemes] = useState([])

    const [states, setStates] = useState([])
    const [districts, setDistricts] = useState([])
    const [blocks, setBlocks] = useState([])
    const [panchayats, setPanchayats] = useState([])
    const [villages, setVillages] = useState([])

    const [manualEntry, setManualEntry] = useState({
        district: false,
        block: false,
        gram_panchayat: false,
        village: false
    })

    const [codes, setCodes] = useState({
        state: '',
        district: '',
        block: '',
        panchayat: '',
        village: ''
    })

    const [formData, setFormData] = useState({
        project_code: projectCode,
        training_type: '',
        objectives_of_training: '',
        date_of_training: new Date().toISOString().split('T')[0],
        organizing_agency: '',
        trainer_name: '',
        crp_coordinator_name: '',
        total_participants: '',
        male_participants: '',
        female_participants: '',
        demonstration_conducted: '',
        practical_session_conducted: '',
        state: '',
        district: '',
        block: '',
        gram_panchayat: '',
        village: '',
        latitude: '',
        longitude: ''
    })

    const [files, setFiles] = useState({
        participantRegister: null,
        attendanceSheet: null,
        trainingPhoto: null,
        gpsPhoto: null
    })

    const [previews, setPreviews] = useState({
        participantRegister: null,
        attendanceSheet: null,
        trainingPhoto: null,
        gpsPhoto: null
    })

    useEffect(() => {
        if (user?.role === 'crp' && user.project_code && projectCode !== user.project_code) {
            navigate('/training/dashboard')
        }
    }, [user, projectCode, navigate])

    useEffect(() => {
        const loadStates = async () => {
            try {
                const result = await locationCache.fetchStates(() => api.getStates(projectCode), projectCode)
                setStates(result.data.data || [])
            } catch (err) {
                console.error('Failed to load states:', err)
            }
        }
        loadStates()
    }, [projectCode])

    useEffect(() => {
        if (codes.state) {
            const loadDistricts = async () => {
                const result = await locationCache.fetchDistricts(() => api.getDistricts(codes.state, projectCode), codes.state, projectCode)
                setDistricts(result.data.data || [])
            }
            loadDistricts()
        } else setDistricts([])
    }, [codes.state, projectCode])

    useEffect(() => {
        if (codes.district) {
            const loadBlocks = async () => {
                const result = await locationCache.fetchBlocks(() => api.getBlocks(codes.district, projectCode), codes.district, projectCode)
                setBlocks(result.data.data || [])
            }
            loadBlocks()
        } else setBlocks([])
    }, [codes.district, projectCode])

    useEffect(() => {
        if (codes.block) {
            const loadPanchayats = async () => {
                const result = await locationCache.fetchPanchayats(() => api.getPanchayats(codes.block, projectCode), codes.block, projectCode)
                setPanchayats(result.data.data || [])
            }
            loadPanchayats()
        } else setPanchayats([])
    }, [codes.block, projectCode])

    useEffect(() => {
        if (codes.block) {
            const loadVillages = async () => {
                const result = await locationCache.fetchVillages(
                    () => api.getVillages(codes.block, projectCode, formData.gram_panchayat),
                    codes.block,
                    projectCode,
                    formData.gram_panchayat
                )
                setVillages(result.data.data || [])
            }
            loadVillages()
        } else setVillages([])
    }, [codes.block, projectCode, formData.gram_panchayat])

    useEffect(() => {
        if (!projectCode) return
        const loadFacilitators = async () => {
            try {
                const cached = await getCachedData(`facilitators_${projectCode}`)
                if (cached) setFacilitators(cached)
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
    }, [projectCode])

    // Load existing training data in edit mode
    useEffect(() => {
        if (isEdit && id) {
            const fetchDetails = async () => {
                try {
                    const response = await api.getTrainingById(id)
                    if (response.data.success) {
                        const t = response.data.training
                        setFormData({
                            project_code: t.project_code || projectCode,
                            training_type: t.training_type || '',
                            objectives_of_training: t.objectives_of_training || '',
                            date_of_training: t.date_of_training ? t.date_of_training.split('T')[0] : '',
                            organizing_agency: t.organizing_agency || '',
                            trainer_name: t.trainer_name || '',
                            crp_coordinator_name: t.crp_coordinator_name || '',
                            total_participants: t.total_participants ?? '',
                            male_participants: t.male_participants ?? '',
                            female_participants: t.female_participants ?? '',
                            demonstration_conducted: t.demonstration_conducted || '',
                            practical_session_conducted: t.practical_session_conducted || '',
                            state: t.state || '',
                            district: t.district || '',
                            block: t.block || '',
                            gram_panchayat: t.gram_panchayat || '',
                            village: t.village || '',
                            latitude: t.latitude || '',
                            longitude: t.longitude || ''
                        })
                        if (t.training_theme) {
                            setSelectedThemes(t.training_theme.split(', ').map(s => s.trim()).filter(Boolean))
                        }
                    }
                } catch (error) {
                    console.error('Error fetching training details:', error)
                } finally {
                    setFetching(false)
                }
            }
            fetchDetails()
        }
    }, [id, isEdit, projectCode])

    // Re-hydration effects: map location names back to IDs for dropdowns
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

    const handleLocationChange = (e) => {
        const { name, value } = e.target
        const text = e.target.options[e.target.selectedIndex].text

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
        setFormData(prev => {
            const updated = { ...prev, [name]: value }

            // Auto-calculate the other gender field
            if (name === 'male_participants') {
                const total = parseInt(prev.total_participants) || 0
                const male = parseInt(value) || 0
                const auto = total - male
                if (total > 0 && auto >= 0) updated.female_participants = String(auto)
            } else if (name === 'female_participants') {
                const total = parseInt(prev.total_participants) || 0
                const female = parseInt(value) || 0
                const auto = total - female
                if (total > 0 && auto >= 0) updated.male_participants = String(auto)
            } else if (name === 'total_participants') {
                // When total changes, reset both gender fields
                updated.male_participants = ''
                updated.female_participants = ''
            }

            return updated
        })
    }

    const toggleTheme = (theme) => {
        setSelectedThemes(prev =>
            prev.includes(theme) ? prev.filter(t => t !== theme) : [...prev, theme]
        )
    }

    const handleGetLocation = async () => {
        setLocationStatus('Fetching')
        try {
            const coords = await getHighAccuracyGPS()
            setFormData(prev => ({
                ...prev,
                latitude: coords.latitude.toFixed(6),
                longitude: coords.longitude.toFixed(6)
            }))
            setLocationStatus('Captured')
        } catch {
            setLocationStatus('Error')
            alert('Could not capture GPS. Please enter coordinates manually.')
        }
    }

    const handleFileChange = async (e) => {
        const { name, files: selectedFiles } = e.target
        const file = selectedFiles[0]
        if (!file) return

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
        if (file.type === 'application/pdf') {
            setPreviews(prev => ({ ...prev, [name]: 'https://cdn-icons-png.flaticon.com/512/337/337946.png' }))
        } else {
            setPreviews(prev => ({ ...prev, [name]: URL.createObjectURL(finalFile) }))
        }
    }

    const validateStep = (currentStep) => {
        const newErrors = {}
        if (currentStep === 1) {
            if (!formData.training_type) newErrors.training_type = 'Required'
            if (selectedThemes.length === 0) newErrors.training_theme = 'Select at least one theme'
            if (!formData.date_of_training) newErrors.date_of_training = 'Required'
            if (!formData.organizing_agency) newErrors.organizing_agency = 'Required'
            if (!formData.crp_coordinator_name) newErrors.crp_coordinator_name = 'Required'
        }
        if (currentStep === 2) {
            if (!formData.state) newErrors.state = 'Required'
            if (!formData.district) newErrors.district = 'Required'
            if (!formData.block) newErrors.block = 'Required'
            if (!formData.village) newErrors.village = 'Required'
        }
        if (currentStep === 3) {
            if (!formData.total_participants && formData.total_participants !== 0) newErrors.total_participants = 'Required'
            if (!formData.demonstration_conducted) newErrors.demonstration_conducted = 'Required'
            // practical_session_conducted UI is disabled — skip validation
            const total = parseInt(formData.total_participants) || 0
            const male = parseInt(formData.male_participants) || 0
            const female = parseInt(formData.female_participants) || 0
            if (total > 0 && (male + female) !== total) {
                newErrors.participants_sum = `Male (${male}) + Female (${female}) = ${male + female}, but Total is ${total}. They must match.`
            }
        }
        if (currentStep === 4 && !isEdit) {
            if (!files.participantRegister) newErrors.participantRegister = 'Required'
            // attendanceSheet UI is disabled — skip validation
            if (!files.trainingPhoto) newErrors.trainingPhoto = 'Required'
        }
        setErrors(newErrors)
        return Object.keys(newErrors).length === 0
    }

    const handleNext = () => {
        if (validateStep(step)) setStep(prev => prev + 1)
    }

    const handleSubmit = async (e) => {
        if (e) e.preventDefault()
        if (isSubmitting || !validateStep(4)) return

        setIsSubmitting(true)
        setLoading(true)

        const finalData = {
            ...formData,
            training_theme: selectedThemes.join(', '),
            total_participants: parseInt(formData.total_participants) || 0,
            male_participants: parseInt(formData.male_participants) || 0,
            female_participants: parseInt(formData.female_participants) || 0,
            submitted_by: user?.email || 'anonymous'
        }

        const data = new FormData()
        Object.keys(finalData).forEach(key => data.append(key, finalData[key]))
        Object.keys(files).forEach(key => {
            if (files[key]) data.append(key, files[key])
        })

        const queueData = {
            moduleType: 'training',
            isEdit,
            trainingId: id,
            formData: finalData,
            files: { ...files }
        }

        try {
            if (!online) {
                const result = await addToQueue(queueData)
                if (result.success) {
                    syncPendingSubmissions().catch(() => { })
                    setSubmitted(true)
                    setTimeout(() => navigate('/training/dashboard'), 2000)
                } else {
                    alert('Failed to queue: ' + result.error)
                    setIsSubmitting(false)
                }
                setLoading(false)
                return
            }

            const response = isEdit
                ? await api.updateTraining(id, data)
                : await api.submitTraining(data)

            if (response.data.success) {
                setSubmitted(true)
                setTimeout(() => navigate('/training/dashboard'), 2000)
            } else {
                throw new Error(response.data.message || 'Submission failed')
            }
        } catch (error) {
            const isNetworkError = !error.response || error.message === 'Network Error' || error.code === 'ERR_NETWORK'
            if (isNetworkError) {
                const result = await addToQueue(queueData)
                if (result.success) {
                    alert('Connection issue: Form saved to offline queue.')
                    setSubmitted(true)
                    setTimeout(() => navigate('/training/dashboard'), 2000)
                    return
                }
            }
            alert('Error saving training: ' + (error.response?.data?.message || error.message))
            setIsSubmitting(false)
        } finally {
            setLoading(false)
        }
    }

    const SummaryItem = ({ label, value }) => (
        <div style={{ padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', gap: '20px' }}>
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{label}</span>
            <span style={{ color: 'white', fontWeight: '500', textAlign: 'right', fontSize: '0.9rem' }}>{value || 'N/A'}</span>
        </div>
    )

    if (fetching) {
        return (
            <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="logo-text">LOADING DATA...</div>
            </div>
        )
    }

    if (submitted) {
        return (
            <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="glass animate-slide-up" style={{ padding: '60px', textAlign: 'center', width: '100%' }}>
                    <div style={{ fontSize: '5rem', color: '#b388ff', marginBottom: '20px' }}>📚</div>
                    <h2 className="logo-text">TRAINING SAVED</h2>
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
                </div>
            )}

            <header className="header-beast animate-slide-up">
                <button type="button" onClick={() => navigate('/training/dashboard')} className="glass" style={{ padding: '10px', color: 'white', cursor: 'pointer' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem' }}>{isEdit ? 'EDIT TRAINING' : 'NEW TRAINING'}</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
                        {!online && '🔴 Offline • '}
                        Step {step} of 4
                    </p>
                </div>
            </header>

            <div className="glass animate-slide-up" style={{ padding: '25px', marginBottom: '80px' }}>
                {step === 1 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#b388ff' }}>BASIC TRAINING INFORMATION</h3>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.training_type ? '#ff6b6b' : 'inherit' }}>Training Type</label>
                            <select className="beast-input" name="training_type" value={formData.training_type} onChange={handleChange}>
                                <option value="">Select Training Type</option>
                                {TRAINING_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.training_theme ? '#ff6b6b' : 'inherit' }}>Training Theme / Subject (Multi-select)</label>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto', padding: '10px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
                                {TRAINING_THEMES.map(theme => (
                                    <label key={theme} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}>
                                        <input
                                            type="checkbox"
                                            checked={selectedThemes.includes(theme)}
                                            onChange={() => toggleTheme(theme)}
                                        />
                                        {theme}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label>Objectives of Training</label>
                            <textarea
                                className="beast-input"
                                name="objectives_of_training"
                                value={formData.objectives_of_training}
                                onChange={handleChange}
                                rows={4}
                                placeholder="Main purpose of the training..."
                            />
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.date_of_training ? '#ff6b6b' : 'inherit' }}>Date of Training</label>
                            <input type="date" className="beast-input" name="date_of_training" value={formData.date_of_training} onChange={handleChange} />
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.organizing_agency ? '#ff6b6b' : 'inherit' }}>Organizing Agency</label>
                            <select className="beast-input" name="organizing_agency" value={formData.organizing_agency} onChange={handleChange}>
                                <option value="">Select Agency</option>
                                <option value="SSSF">SSSF</option>
                                <option value="Project Team">Project Team</option>
                            </select>
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label>Trainer Name</label>
                            <input className="beast-input" name="trainer_name" value={formData.trainer_name} onChange={handleChange} placeholder="Facilitator / resource person" />
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.crp_coordinator_name ? '#ff6b6b' : 'inherit' }}>CRP / Coordinator Name</label>
                            <select className="beast-input" name="crp_coordinator_name" value={formData.crp_coordinator_name} onChange={handleChange}>
                                <option value="">Select CRP / Coordinator</option>
                                {facilitators.map(f => (
                                    <option key={f.id || f.name} value={f.name}>{f.name}</option>
                                ))}
                            </select>
                        </div>

                        <button className="beast-btn" style={{ width: '100%' }} onClick={handleNext}>Next Step</button>
                    </div>
                )}

                {step === 2 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#b388ff' }}>TRAINING VENUE</h3>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.state ? '#ff6b6b' : 'inherit' }}>State</label>
                            <select className="beast-input" name="state" value={codes.state} onChange={handleLocationChange}>
                                <option value="">Select State</option>
                                {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>

                        {['district', 'block', 'gram_panchayat', 'village'].map((field) => {
                            const labelMap = { district: 'District', block: 'Block / Taluka', gram_panchayat: 'Gram Panchayat', village: 'Village' }
                            const codeKey = field === 'gram_panchayat' ? 'panchayat' : field
                            const listMap = { district: districts, block: blocks, gram_panchayat: panchayats, village: villages }
                            const parentReady = field === 'district' ? codes.state : field === 'block' ? codes.district : codes.block

                            return (
                                <div key={field} style={{ marginBottom: '20px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                                        <label style={{ color: errors[field === 'gram_panchayat' ? 'gram_panchayat' : field] ? '#ff6b6b' : 'inherit' }}>{labelMap[field]}</label>
                                        <span
                                            onClick={() => setManualEntry(prev => ({ ...prev, [field]: !prev[field] }))}
                                            style={{ fontSize: '0.75rem', color: '#b388ff', cursor: 'pointer' }}
                                        >
                                            {manualEntry[field] ? '📋 Select List' : '✍️ Manual'}
                                        </span>
                                    </div>
                                    {manualEntry[field] ? (
                                        <input
                                            className="beast-input"
                                            name={field}
                                            value={formData[field]}
                                            placeholder={`Type ${labelMap[field]}`}
                                            onChange={handleChange}
                                        />
                                    ) : (
                                        <select
                                            className="beast-input"
                                            name={field}
                                            value={codes[codeKey]}
                                            disabled={!parentReady && !manualEntry.block}
                                            onChange={handleLocationChange}
                                        >
                                            <option value="">Select {labelMap[field]}</option>
                                            {listMap[field].map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                                        </select>
                                    )}
                                </div>
                            )
                        })}

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="glass" style={{ flex: 1, padding: '12px', color: 'white', cursor: 'pointer' }} onClick={() => setStep(1)}>Back</button>
                            <button className="beast-btn" style={{ flex: 2 }} onClick={handleNext}>Next Step</button>
                        </div>
                    </div>
                )}

                {step === 3 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#b388ff' }}>PARTICIPANTS & GPS</h3>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.total_participants ? '#ff6b6b' : 'inherit' }}>Total Participants</label>
                            <input type="number" className="beast-input" name="total_participants" value={formData.total_participants} onChange={handleChange} min="0" />
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '15px', marginBottom: '8px' }}>
                                <div>
                                    <label>Male Participants</label>
                                    <input type="number" className="beast-input" name="male_participants" value={formData.male_participants} onChange={handleChange} min="0" />
                                </div>
                                <div>
                                    <label>Female Participants</label>
                                    <input type="number" className="beast-input" name="female_participants" value={formData.female_participants} onChange={handleChange} min="0" />
                                </div>
                            </div>

                            {/* Live sum indicator */}
                            {(() => {
                                const total = parseInt(formData.total_participants) || 0
                                const male = parseInt(formData.male_participants) || 0
                                const female = parseInt(formData.female_participants) || 0
                                const sum = male + female
                                const isMatch = total > 0 && sum === total
                                const hasInput = male > 0 || female > 0
                                if (!hasInput && !errors.participants_sum) return null
                                return (
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '10px',
                                        padding: '8px 12px',
                                        borderRadius: '8px',
                                        marginTop: '10px',
                                        background: isMatch ? 'rgba(0,230,118,0.08)' : 'rgba(255,107,107,0.08)',
                                        border: `1px solid ${isMatch ? 'rgba(0,230,118,0.3)' : 'rgba(255,107,107,0.3)'}`,
                                        transition: 'all 0.3s ease'
                                    }}>
                                        <span style={{ fontSize: '1rem' }}>{isMatch ? '✅' : '⚠️'}</span>
                                        <span style={{ fontSize: '0.82rem', color: isMatch ? '#00e676' : '#ff6b6b', fontWeight: '600' }}>
                                            Male {male} + Female {female} = <strong>{sum}</strong>
                                            {total > 0 && !isMatch && ` (Total is ${total} — must match)`}
                                            {isMatch && ' ✓ Counts match!'}
                                        </span>
                                    </div>
                                )
                            })()}
                        </div>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.demonstration_conducted ? '#ff6b6b' : 'inherit' }}>Demonstration Conducted</label>
                            <select className="beast-input" name="demonstration_conducted" value={formData.demonstration_conducted} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        {/*<div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.practical_session_conducted ? '#ff6b6b' : 'inherit' }}>Practical Session Conducted</label>
                            <select className="beast-input" name="practical_session_conducted" value={formData.practical_session_conducted} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>*/}

                        <div style={{ marginBottom: '25px', padding: '15px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                                <label style={{ margin: 0 }}>GPS Location (Venue Geo-tag)</label>
                                <span style={{ fontSize: '0.7rem', color: locationStatus === 'Captured' ? '#00e676' : 'var(--text-secondary)' }}>
                                    {locationStatus === 'Captured' ? '✓ CAPTURED' : locationStatus.toUpperCase()}
                                </span>
                            </div>
                            <button type="button" className="glass" style={{ width: '100%', padding: '12px', marginBottom: '15px', color: '#b388ff', cursor: 'pointer', fontWeight: '600' }} onClick={handleGetLocation} disabled={locationStatus === 'Fetching'}>
                                {locationStatus === 'Fetching' ? 'ACQUIRING SIGNAL...' : 'CAPTURE GPS LOCATION'}
                            </button>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                <input type="number" step="any" className="beast-input" name="latitude" value={formData.latitude} onChange={handleChange} placeholder="Latitude" />
                                <input type="number" step="any" className="beast-input" name="longitude" value={formData.longitude} onChange={handleChange} placeholder="Longitude" />
                            </div>
                        </div>

                        {/*<div style={{ marginBottom: '20px' }}>
                            <label>GPS Photo (Optional geo-tag photo)</label>
                            <input type="file" className="beast-input" name="gpsPhoto" accept="image/jpeg,image/png" onChange={handleFileChange} />
                            {previews.gpsPhoto && !previews.gpsPhoto.includes('flaticon') && (
                                <img src={previews.gpsPhoto} alt="GPS" style={{ width: '120px', height: '120px', objectFit: 'cover', marginTop: '10px', borderRadius: '8px' }} />
                            )}
                        </div>*/}

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="glass" style={{ flex: 1, padding: '12px', color: 'white', cursor: 'pointer' }} onClick={() => setStep(2)}>Back</button>
                            <button className="beast-btn" style={{ flex: 2 }} onClick={handleNext}>Next Step</button>
                        </div>
                    </div>
                )}

                {step === 4 && (
                    <div className="fade-in">
                        <h3 style={{ marginBottom: '20px', fontSize: '1.1rem', color: '#b388ff' }}>DOCUMENTS & REVIEW</h3>

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.participantRegister ? '#ff6b6b' : 'inherit' }}>Participant Register {isEdit && '(Leave blank to keep current)'}</label>
                            <input type="file" className="beast-input" name="participantRegister" accept="image/jpeg,image/png,application/pdf" onChange={handleFileChange} />
                        </div>

                        {/*<div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.attendanceSheet ? '#ff6b6b' : 'inherit' }}>Attendance Sheet {isEdit && '(Leave blank to keep current)'}</label>
                            <input type="file" className="beast-input" name="attendanceSheet" accept="image/jpeg,image/png,application/pdf" onChange={handleFileChange} />
                        </div>*/}

                        <div style={{ marginBottom: '20px' }}>
                            <label style={{ color: errors.trainingPhoto ? '#ff6b6b' : 'inherit' }}>Training Photo {isEdit && '(Leave blank to keep current)'}</label>
                            <input type="file" className="beast-input" name="trainingPhoto" accept="image/jpeg,image/png" onChange={handleFileChange} />
                        </div>

                        <div style={{ marginTop: '30px', marginBottom: '20px', padding: '15px', background: 'rgba(179,136,255,0.05)', borderRadius: '12px' }}>
                            <h4 style={{ color: '#b388ff', marginBottom: '10px' }}>Summary</h4>
                            <SummaryItem label="Training Type" value={formData.training_type} />
                            <SummaryItem label="Themes" value={selectedThemes.join(', ')} />
                            <SummaryItem label="Date" value={formData.date_of_training} />
                            <SummaryItem label="Venue" value={`${formData.village}, ${formData.block}, ${formData.district}`} />
                            <SummaryItem label="Participants" value={`Total: ${formData.total_participants} (M: ${formData.male_participants}, F: ${formData.female_participants})`} />
                            <SummaryItem label="Trainer" value={formData.trainer_name} />
                            <SummaryItem label="CRP" value={formData.crp_coordinator_name} />
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="glass" style={{ flex: 1, padding: '12px', color: 'white', cursor: 'pointer' }} onClick={() => setStep(3)}>Back</button>
                            <button className="beast-btn" style={{ flex: 2, background: '#b388ff' }} onClick={handleSubmit} disabled={isSubmitting}>
                                {isSubmitting ? 'SUBMITTING...' : 'SUBMIT TRAINING'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default TrainingForm
