import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import * as locationCache from '../utils/locationCache'
import { isOnline, addToQueue } from '../utils/offlineQueue'
import { compressImage } from '../utils/imageCompressor'
import { getHighAccuracyGPS } from '../utils/gpsHelper'

const MonitoringSurveyForm = () => {
    const { projectCode } = useParams()
    const navigate = useNavigate()
    const { user } = useAuth()
    const [step, setStep] = useState(1)
    const [loading, setLoading] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [allFarmers, setAllFarmers] = useState([])
    const [farmerParcels, setFarmerParcels] = useState([])
    const [selectedFarmerId, setSelectedFarmerId] = useState('')

    // Location States
    const [states, setStates] = useState([])
    const [districts, setDistricts] = useState([])
    const [blocks, setBlocks] = useState([])
    const [panchayats, setPanchayats] = useState([])
    const [villages, setVillages] = useState([])

    // Manual Entry Toggle State
    const [manualEntry, setManualEntry] = useState({
        district: false,
        block: false,
        grampanchayat: false,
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
        // Basic Info
        farmer_id: '',
        farmer_name: '',
        district: '',
        block: '',
        village: '',
        grampanchayat: '',
        project: projectCode || '',

        // Survey Data - Steps
        area_of_the_land_parcel_in_ha: '',
        longitude_geocoordinates_of_land_parcel: '',
        latitude_geocoordinates_of_land_parcel: '',
        in_which_year_was_this_plantation_done: '',
        which_species_is_planted_in_your_farm: '',
        how_many_plants_were_planted_in_the_main_field: '',
        how_many_plants_were_planted_along_the_boundary: '',
        what_is_the_mortality_number_at_the_plantation_site: '',
        specie_wise_break_of_mortality: '',
        did_you_do_replant_or_gap_filling_for_dead_plants: '',
        what_major_problems_or_natural_events_affected_the_plantation: '',
        nearest_water_source_for_irrigation: '',
        what_is_the_source_of_irrigation_on_your_farm: '',
        is_the_plantation_protected_by_fencing: '',
        is_antifungal_or_anti_termite_treatment_applied_in_your_field: '',
        is_bio_manure_or_fym_applied_in_your_field: '',
        frequency_of_cleaning_operations_being_done_on_the_farm: '',
        have_you_noticed_any_pests_or_diseases_on_the_plants: '',
        if_pests_noticed_what_measures_have_been_taken_to_manage: '',
        does_your_household_currently_have_access_to_basic_services: '',
        has_your_household_earned_any_income_from_this_land: '',
        how_much_annual_income_increase_occurred_through_intercropping: '',
        how_much_annual_income_increase_occurred_through_selling_produce: '',
        do_you_consider_these_trees_as_a_long_term_financial_asset: '',
        which_activities_related_to_plantation_are_done_by_women: '',
        who_usually_attends_project_meetings_or_training_programs: '',
        who_mainly_decided_which_tree_species_to_plant: '',
        who_manages_or_decide_how_the_income_from_plantation_is_used: '',
        have_you_attended_any_training_or_capacity_building_workshop: '',
        after_plantation_has_there_been_less_soil_run_off: '',
        do_you_feel_soil_quality_or_moisture_in_land_has_improved: '',
        have_you_seen_more_birds_bees_butterflies_in_this_area: '',
        have_any_new_natural_or_native_species_grown_on_their_own: '',
        did_your_farmland_have_invasive_alien_plant_species_before: '',
        did_project_activities_help_to_reduce_invasive_species: '',
        do_the_trees_help_protect_crops_during_extreme_weather: '',
        has_income_been_generated_from_biodiversity_related_activities: '',
        how_much_income_is_generated_annually_from_biodiversity: '',
        percentage_of_your_land_under_plantation: '',
        are_there_any_women_self_help_groups_shgs_in_your_village: '',
        how_active_are_these_shgs: '',
        are_shgs_involved_in_any_plantation_related_work: '',
        shgs_interested_in_future_plantation_livelihood_activities: '',
        overall_how_satisfied_are_you_with_this_plantation: '',
        what_are_the_main_problems_you_are_facing_with_this_plantation: '',
        what_kind_of_support_do_you_need_from_the_project_team: ''
    })

    const [fencingPhoto, setFencingPhoto] = useState(null)
    const [photoPreview, setPhotoPreview] = useState(null)

    // Farmer Data Fetching (from Module 2 - Land Parcel)
    useEffect(() => {
        if (!user?.email) return

        const fetchFarmers = async () => {
            try {
                const res = await api.getModule3Farmers(user.email)
                if (res.data.success) {
                    console.log("Fetched farmers for Monitoring:", res.data.farmers)
                    const farmersData = res.data.farmers || []
                    const uniqueFarmersMap = {}
                    farmersData.forEach(f => {
                        const fId = f.unique_farmer_id || f.id || `F-${f.farmerName || f.name_of_the_farmer || 'un'}-${f.contact || 'un'}`

                        // Parse parcels if they are nested as JSON string
                        let parsedParcels = []
                        try {
                            if (f.landParcels) {
                                parsedParcels = typeof f.landParcels === 'string' ? JSON.parse(f.landParcels) : f.landParcels
                            } else if (f.landparcels) { // Handle snake_case from some DBs
                                parsedParcels = typeof f.landparcels === 'string' ? JSON.parse(f.landparcels) : f.landparcels
                            }
                        } catch (e) {
                            console.error("Error parsing parcels for farmer:", fId, e)
                        }

                        if (!uniqueFarmersMap[fId]) {
                            uniqueFarmersMap[fId] = {
                                fId: fId,
                                id: f.id,
                                name: f.farmerName || f.name_of_the_farmer || f.farmer_name || f.name || 'Unknown Farmer',
                                details: f,
                                parcels: parsedParcels.length > 0 ? parsedParcels : [f] // Fallback to entire record as one parcel if none found
                            }
                        } else {
                            // If we have multiple records for the same farmer ID (unlikely with nested format, but possible with flat)
                            if (parsedParcels.length > 0) {
                                uniqueFarmersMap[fId].parcels = [...uniqueFarmersMap[fId].parcels, ...parsedParcels]
                            } else {
                                uniqueFarmersMap[fId].parcels.push(f)
                            }
                        }
                    })
                    setAllFarmers(Object.values(uniqueFarmersMap))
                }
            } catch (err) {
                console.error("Failed to fetch farmers:", err)
            }
        }
        fetchFarmers()
    }, [user?.email])

    // Location Data Fetching
    useEffect(() => {
        const loadStates = async () => {
            try {
                const result = await locationCache.fetchStates(() => api.getStates(projectCode), projectCode)
                setStates(result.data.data || [])
            } catch (err) { console.error("States load error:", err) }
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
        }
    }, [codes.state, projectCode])

    useEffect(() => {
        if (codes.district) {
            const loadBlocks = async () => {
                const result = await locationCache.fetchBlocks(() => api.getBlocks(codes.district, projectCode), codes.district, projectCode)
                setBlocks(result.data.data || [])
            }
            loadBlocks()
        }
    }, [codes.district, projectCode])

    useEffect(() => {
        if (codes.block) {
            const loadPanchayats = async () => {
                const result = await locationCache.fetchPanchayats(() => api.getPanchayats(codes.block, projectCode), codes.block, projectCode)
                setPanchayats(result.data.data || [])
            }
            loadPanchayats()
        }
    }, [codes.block, projectCode])

    useEffect(() => {
        if (codes.block) {
            const loadVillages = async () => {
                const result = await locationCache.fetchVillages(() => api.getVillages(codes.block, projectCode, formData.grampanchayat), codes.block, projectCode, formData.grampanchayat)
                setVillages(result.data.data || [])
            }
            loadVillages()
        }
    }, [codes.block, projectCode, formData.grampanchayat])

    const handleFarmerSelect = (e) => {
        const farmerId = e.target.value
        setSelectedFarmerId(farmerId)
        const farmer = allFarmers.find(f => f.fId === farmerId)

        if (farmer) {
            console.log("Selected Farmer:", farmer)
            setFarmerParcels(farmer.parcels)

            const fDetails = farmer.details || {}
            setFormData(prev => ({
                ...prev,
                farmer_id: farmer.fId,
                farmer_name: farmer.name,
                // Auto-fill core identification from farmer record
                district: fDetails.district || prev.district,
                block: fDetails.block || prev.block,
                village: fDetails.village || prev.village,
                grampanchayat: fDetails.gram_panchayat || fDetails.grampanchayat || prev.grampanchayat
            }))
            setManualEntry({ district: true, block: true, grampanchayat: true, village: true })

            if (farmer.parcels.length > 0) {
                alert(`✓ Found ${farmer.parcels.length} land parcel(s) for this farmer. Go to Step 2 to select the specific parcel.`)
            }
        } else {
            setFarmerParcels([])
            setFormData(prev => ({ ...prev, farmer_id: '', farmer_name: '' }))
        }
    }

    const handleParcelSelect = (e) => {
        const parcelId = e.target.value
        if (!parcelId) return

        const parcel = farmerParcels.find(p => String(p.id) === parcelId)

        if (parcel) {
            console.log("Selected Parcel Data:", parcel)

            // Robust mapping for area (handling 0 explicitly)
            const area = (parcel.area_of_the_land_parcel_in_ha !== undefined && parcel.area_of_the_land_parcel_in_ha !== null) ? parcel.area_of_the_land_parcel_in_ha :
                (parcel.areaInHectares !== undefined && parcel.areaInHectares !== null) ? parcel.areaInHectares :
                    (parcel.area_ha !== undefined && parcel.area_ha !== null) ? parcel.area_ha :
                        (parcel.total_area_ha !== undefined && parcel.total_area_ha !== null) ? parcel.total_area_ha :
                            (parcel.plotSize !== undefined && parcel.plotSize !== null) ? parcel.plotSize :
                                (parcel.totalAreaInHectares !== undefined && parcel.totalAreaInHectares !== null) ? parcel.totalAreaInHectares : null

            // Robust mapping for coordinates
            let lat = parcel.latitude || parcel.lat ||
                (parcel.coordinates?.latitude ? (Array.isArray(parcel.coordinates.latitude) ? parcel.coordinates.latitude[0] : parcel.coordinates.latitude) : null)
            let lon = parcel.longitude || parcel.lon ||
                (parcel.coordinates?.longitude ? (Array.isArray(parcel.coordinates.longitude) ? parcel.coordinates.longitude[0] : parcel.coordinates.longitude) : null)

            // Geometry fallback (nested arrays)
            if (!lat && parcel.geometry?.coordinates) {
                const coords = parcel.geometry.coordinates
                if (Array.isArray(coords)) {
                    // Handle Point or Polygon first coordinate
                    const first = Array.isArray(coords[0]) ? (Array.isArray(coords[0][0]) ? coords[0][0] : coords[0]) : coords
                    lon = first[0]
                    lat = first[1]
                }
            }

            setFormData(prev => ({
                ...prev,
                area_of_the_land_parcel_in_ha: area !== null ? area : prev.area_of_the_land_parcel_in_ha,
                latitude_geocoordinates_of_land_parcel: lat || prev.latitude_geocoordinates_of_land_parcel,
                longitude_geocoordinates_of_land_parcel: lon || prev.longitude_geocoordinates_of_land_parcel,

                // identification
                district: parcel.district || prev.district,
                block: parcel.block || prev.block,
                village: parcel.village || prev.village,
                grampanchayat: parcel.gram_panchayat || parcel.grampanchayat || prev.grampanchayat
            }))
            console.log("Auto-filled Data:", { area, lat, lon })
            alert(`✓ Parcel ${parcel.parcelName || ''} selected and details auto-filled!`)
        }
    }

    const handleAutoFill = async () => {
        // Keeping for manual ID entry if needed, but primarily using dropdown now
        if (!formData.farmer_id) return
        setLoading(true)
        try {
            const res = await api.getFarmerById(formData.farmer_id)
            if (res.data.success && res.data.farmer) {
                const f = res.data.farmer
                setFormData(prev => ({
                    ...prev,
                    name_of_the_farmer: f.name || prev.name_of_the_farmer,
                    district: f.district || prev.district,
                    block: f.block || prev.block,
                    village: f.village || prev.village,
                    grampanchayat: f.gram_panchayat || f.grampanchayat || prev.grampanchayat,
                    area_of_the_land_parcel_in_ha: f.total_area_ha || prev.area_of_the_land_parcel_in_ha,
                    latitude_geocoordinates_of_land_parcel: f.latitude || prev.latitude_geocoordinates_of_land_parcel,
                    longitude_geocoordinates_of_land_parcel: f.longitude || prev.longitude_geocoordinates_of_land_parcel
                }))
                setManualEntry({ district: true, block: true, grampanchayat: true, village: true })
                alert("✓ Details found from Land Parcel (Module 2) and auto-filled!")
            } else {
                alert("No farmer found with this ID in our records.")
            }
        } catch (err) {
            console.error("Auto-fetch error:", err)
            alert("Error fetching farmer details.")
        } finally {
            setLoading(false)
        }
    }

    const handleLocationChange = (e) => {
        const { name, value } = e.target
        const text = e.target.options[e.target.selectedIndex]?.text || ''

        if (name === 'state') {
            setCodes({ state: value, district: '', block: '', panchayat: '', village: '' })
            setFormData(prev => ({ ...prev, district: '', block: '', gram_panchayat: '', village: '' }))
        } else if (name === 'district') {
            setCodes(prev => ({ ...prev, district: value, block: '', panchayat: '', village: '' }))
            setFormData(prev => ({ ...prev, district: text, block: '', gram_panchayat: '', village: '' }))
        } else if (name === 'block') {
            setCodes(prev => ({ ...prev, block: value, panchayat: '', village: '' }))
            setFormData(prev => ({ ...prev, block: text, gram_panchayat: '', village: '' }))
        } else if (name === 'gram_panchayat') {
            setCodes(prev => ({ ...prev, panchayat: value }))
            setFormData(prev => ({ ...prev, gram_panchayat: text }))
        } else if (name === 'village') {
            setCodes(prev => ({ ...prev, village: value }))
            setFormData(prev => ({ ...prev, village: text }))
        }
    }

    const handleCheckboxChange = (e, fieldName) => {
        const { value, checked } = e.target
        setFormData(prev => {
            const currentValues = prev[fieldName] ? prev[fieldName].split(', ') : []
            let newValues
            if (checked) {
                newValues = [...currentValues, value]
            } else {
                newValues = currentValues.filter(v => v !== value)
            }
            return { ...prev, [fieldName]: newValues.join(', ') }
        })
    }

    const handleChange = (e) => {
        const { name, value } = e.target
        setFormData(prev => ({ ...prev, [name]: value }))
    }

    const handleCaptureLocation = async () => {
        try {
            const pos = await getHighAccuracyGPS(5, 10000)
            setFormData(prev => ({
                ...prev,
                latitude_geocoordinates_of_land_parcel: pos.coords.latitude.toFixed(6),
                longitude_geocoordinates_of_land_parcel: pos.coords.longitude.toFixed(6)
            }))
            alert("✓ Location Captured!")
        } catch (error) {
            alert("Location Error: " + error.message)
        }
    }

    const handleFileChange = async (e) => {
        const file = e.target.files[0]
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

            setFencingPhoto(finalFile)
            
            if (file.type === 'application/pdf') {
                setPhotoPreview('https://cdn-icons-png.flaticon.com/512/337/337946.png')
            } else {
                setPhotoPreview(URL.createObjectURL(finalFile))
            }
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)

        const payload = new FormData()
        Object.keys(formData).forEach(key => payload.append(key, formData[key]))
        if (fencingPhoto) payload.append('fencingPhoto', fencingPhoto)
        payload.append('submitted_by', user?.email || 'unknown')

        try {
            if (!isOnline()) {
                await addToQueue({ type: 'monitoring', data: formData, hasFile: !!fencingPhoto })
                alert("📡 Offline: Saved to queue!")
                navigate('/monitoring/dashboard')
                return
            }

            const res = await api.submitMonitoringSurvey(payload)
            if (res.data.success) {
                setSubmitted(true)
                setTimeout(() => navigate('/monitoring/dashboard'), 2000)
            }
        } catch (err) {
            alert("Submission error: " + err.message)
        } finally {
            setLoading(false)
        }
    }

    if (submitted) return (
        <div className="app-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="glass animate-slide-up" style={{ padding: '60px', textAlign: 'center' }}>
                <div style={{ fontSize: '5rem', color: '#ffab40', marginBottom: '20px' }}>✅</div>
                <h2 className="logo-text">SURVEY SUBMITTED</h2>
                <p>Redirecting to dashboard...</p>
            </div>
        </div>
    )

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
                <button onClick={() => navigate('/monitoring/dashboard')} className="glass" style={{ padding: '10px', color: 'white' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div style={{ textAlign: 'right' }}>
                    <h3 className="logo-text" style={{ fontSize: '1.2rem' }}>NEW MONITORING SURVEY</h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Step {step} of 5 • {projectCode}</p>
                </div>
            </header>

            <form onSubmit={handleSubmit} className="glass animate-slide-up" style={{ padding: '25px', marginBottom: '80px' }}>

                {/* STEP 1: BASIC INFO & LOCATION */}
                {step === 1 && (
                    <div className="fade-in">
                        <h4 style={{ color: '#ffab40', marginBottom: '20px' }}>1. Basic Farmer & Location Details</h4>
                        <div className="form-group">
                            <label>Select Farmer (from Land Parcel Module 2)</label>
                            <select
                                className="beast-input"
                                value={selectedFarmerId}
                                onChange={handleFarmerSelect}
                                style={{ border: '1px solid #ffab40' }}
                            >
                                <option value="">-- Choose Farmer --</option>
                                {allFarmers.map(f => (
                                    <option key={f.fId} value={f.fId}>{f.name} ({f.fId})</option>
                                ))}
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Farmer Unique ID</label>
                            <input
                                className="beast-input"
                                name="farmer_id"
                                value={formData.farmer_id}
                                onChange={handleChange}
                                required
                                placeholder="e.g. FCF-DUM-001"
                                readOnly={!!selectedFarmerId}
                            />
                        </div>

                        <div className="form-group">
                            <label>Name of the Farmer</label>
                            <input
                                className="beast-input"
                                name="farmer_name"
                                value={formData.farmer_name}
                                onChange={handleChange}
                                required
                                readOnly={!!selectedFarmerId}
                            />
                        </div>



                        <div className="form-group">
                            <label>State</label>
                            <select className="beast-input" name="state" value={codes.state} onChange={handleLocationChange} required>
                                <option value="">Select State</option>
                                {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>

                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <label>District</label>
                                <span onClick={() => setManualEntry(p => ({ ...p, district: !p.district }))} style={{ fontSize: '0.7rem', color: '#ffab40', cursor: 'pointer' }}>
                                    {manualEntry.district ? 'Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.district ? (
                                <input className="beast-input" name="district" value={formData.district} onChange={handleChange} />
                            ) : (
                                <select className="beast-input" name="district" value={codes.district} onChange={handleLocationChange} required disabled={!codes.state}>
                                    <option value="">Select District</option>
                                    {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            )}
                        </div>

                        {/* Similar logic for Block, GP, Village... */}
                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <label>Block</label>
                                <span onClick={() => setManualEntry(p => ({ ...p, block: !p.block }))} style={{ fontSize: '0.7rem', color: '#ffab40', cursor: 'pointer' }}>
                                    {manualEntry.block ? 'Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.block ? (
                                <input className="beast-input" name="block" value={formData.block} onChange={handleChange} />
                            ) : (
                                <select className="beast-input" name="block" value={codes.block} onChange={handleLocationChange} required disabled={!codes.district}>
                                    <option value="">Select Block</option>
                                    {blocks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                            )}
                        </div>

                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <label>Gram Panchayat</label>
                                <span onClick={() => setManualEntry(p => ({ ...p, grampanchayat: !p.grampanchayat }))} style={{ fontSize: '0.7rem', color: '#ffab40', cursor: 'pointer' }}>
                                    {manualEntry.grampanchayat ? 'Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.grampanchayat ? (
                                <input className="beast-input" name="grampanchayat" value={formData.grampanchayat} onChange={handleChange} />
                            ) : (
                                <select className="beast-input" name="grampanchayat" value={codes.panchayat} onChange={handleLocationChange} required disabled={!codes.block}>
                                    <option value="">Select GP</option>
                                    {panchayats.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            )}
                        </div>

                        <div className="form-group">
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <label>Village</label>
                                <span onClick={() => setManualEntry(p => ({ ...p, village: !p.village }))} style={{ fontSize: '0.7rem', color: '#ffab40', cursor: 'pointer' }}>
                                    {manualEntry.village ? 'Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.village ? (
                                <input className="beast-input" name="village" value={formData.village} onChange={handleChange} />
                            ) : (
                                <select className="beast-input" name="village" value={codes.village} onChange={handleLocationChange} required disabled={!codes.block}>
                                    <option value="">Select Village</option>
                                    {villages.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                </select>
                            )}
                        </div>

                        <button type="button" className="beast-btn" style={{ width: '100%', border: '1px solid #ffab40', color: '#ffab40' }} onClick={() => setStep(2)}>Next: Plantation Details 👉</button>
                    </div>
                )}

                {/* STEP 2: PLANTATION DETAILS */}
                {step === 2 && (
                    <div className="fade-in">
                        <h4 style={{ color: '#ffab40', marginBottom: '20px' }}>2. Plantation & Area Details</h4>

                        {farmerParcels.length > 0 && (
                            <div className="form-group animate-slide-up">
                                <label>Select Land Parcel</label>
                                <select
                                    className="beast-input"
                                    onChange={handleParcelSelect}
                                    style={{ border: '1px solid #64ffda' }}
                                >
                                    <option value="">-- Choose Parcel --</option>
                                    {farmerParcels.map((p, idx) => {
                                        const areaVal = p.area_of_the_land_parcel_in_ha || p.areaInHectares || p.area_ha || p.total_area_ha || p.plotSize || p.totalAreaInHectares || '0'
                                        return (
                                            <option key={p.id || idx} value={p.id}>
                                                {p.parcelName || p.name || `Parcel ${idx + 1}`}: {p.village || ''} ({areaVal} ha)
                                            </option>
                                        )
                                    })}
                                </select>
                            </div>
                        )}

                        <div className="form-group">
                            <label>Area of the land parcel in HA</label>
                            <input
                                type="number"
                                step="0.001"
                                className="beast-input"
                                name="area_of_the_land_parcel_in_ha"
                                value={formData.area_of_the_land_parcel_in_ha}
                                onChange={handleChange}
                                placeholder="Auto-filled from Parcel"
                            />
                        </div>

                        <div className="form-group">
                            <label>GPS Coordinates (Auto-filled)</label>
                            <div className="glass" style={{ padding: '10px', fontSize: '0.85rem', color: '#64ffda', background: 'rgba(100, 255, 218, 0.05)', border: '1px solid rgba(100, 255, 218, 0.2)' }}>
                                {formData.latitude_geocoordinates_of_land_parcel && formData.longitude_geocoordinates_of_land_parcel ? (
                                    <span>📍 {formData.latitude_geocoordinates_of_land_parcel}, {formData.longitude_geocoordinates_of_land_parcel}</span>
                                ) : (
                                    <span style={{ color: 'var(--text-secondary)' }}>No coordinates selected. Select a parcel above.</span>
                                )}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>In which year was this plantation done?</label>
                            <input type="number" className="beast-input" name="in_which_year_was_this_plantation_done" value={formData.in_which_year_was_this_plantation_done} onChange={handleChange} />
                        </div>

                        <div className="form-group">
                            <label>Which species is planted in your farm? (select all that apply)</label>
                            <div className="glass" style={{ padding: '15px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)' }}>
                                {['Arjun (Terminalia arjuna)', 'Teak (Tectona grandis)', 'Mango (Mangifera indica)', 'Sonajhuri (Acacia auriculiformis)'].map(species => (
                                    <label key={species} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                        <input
                                            type="checkbox"
                                            value={species}
                                            checked={formData.which_species_is_planted_in_your_farm?.includes(species)}
                                            onChange={(e) => handleCheckboxChange(e, 'which_species_is_planted_in_your_farm')}
                                            style={{ width: '18px', height: '18px', accentColor: '#ffab40' }}
                                        />
                                        {species}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>How many plants were planted in the main field?</label>
                            <input type="number" className="beast-input" name="how_many_plants_were_planted_in_the_main_field" value={formData.how_many_plants_were_planted_in_the_main_field} onChange={handleChange} />
                        </div>

                        <div className="form-group">
                            <label>How many plants were planted along the boundary?</label>
                            <input type="number" className="beast-input" name="how_many_plants_were_planted_along_the_boundary" value={formData.how_many_plants_were_planted_along_the_boundary} onChange={handleChange} />
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" className="beast-btn glass" style={{ flex: 1 }} onClick={() => setStep(1)}>Back</button>
                            <button type="button" className="beast-btn" style={{ flex: 2, border: '1px solid #ffab40', color: '#ffab40' }} onClick={() => setStep(3)}>Next: Maintenance 👉</button>
                        </div>
                    </div>
                )}

                {/* STEP 3: MAINTENANCE & MORTALITY */}
                {step === 3 && (
                    <div className="fade-in">
                        <h4 style={{ color: '#ffab40', marginBottom: '20px' }}>3. Mortality & Maintenance</h4>

                        <div className="form-group">
                            <label>What is the mortality number at the plantation site?</label>
                            <input type="number" className="beast-input" name="what_is_the_mortality_number_at_the_plantation_site" value={formData.what_is_the_mortality_number_at_the_plantation_site} onChange={handleChange} />
                        </div>

                        <div className="form-group">
                            <label>Specie-wise break of mortality</label>
                            <textarea className="beast-input" name="specie_wise_break_of_mortality" value={formData.specie_wise_break_of_mortality} onChange={handleChange} rows="2"></textarea>
                        </div>

                        <div className="form-group">
                            <label>Did you do replant or gap filling for dead plants?</label>
                            <select className="beast-input" name="did_you_do_replant_or_gap_filling_for_dead_plants" value={formData.did_you_do_replant_or_gap_filling_for_dead_plants} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>What major problems or natural events affected the plantation?</label>
                            <select
                                className="beast-input"
                                name="what_major_problems_or_natural_events_affected_the_plantation"
                                value={formData.what_major_problems_or_natural_events_affected_the_plantation}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Problem --</option>
                                <option value="Drought / lack of rainfall">Drought / lack of rainfall</option>
                                <option value="Flood / waterlogging">Flood / waterlogging</option>
                                <option value="Strong winds / cyclone">Strong winds / cyclone</option>
                                <option value="Extreme heat or cold">Extreme heat or cold</option>
                                <option value="Pest or disease attack">Pest or disease attack</option>
                                <option value="Grazing by animals / wildlife">Grazing by animals / wildlife</option>
                                <option value="No major problems">No major problems</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Nearest water source for irrigation</label>
                            <select
                                className="beast-input"
                                name="nearest_water_source_for_irrigation"
                                value={formData.nearest_water_source_for_irrigation}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Source --</option>
                                <option value="River / stream / nallah">River / stream / nallah</option>
                                <option value="Pond / tank">Pond / tank</option>
                                <option value="Farm Pond">Farm Pond</option>
                                <option value="Canal">Canal</option>
                                <option value="Rainfed only (no irrigation source)">Rainfed only (no irrigation source)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>What is the source of irrigation on your farm?</label>
                            <select
                                className="beast-input"
                                name="what_is_the_source_of_irrigation_on_your_farm"
                                value={formData.what_is_the_source_of_irrigation_on_your_farm}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Method --</option>
                                <option value="Only rainwater">Only rainwater</option>
                                <option value="Manual watering">Manual watering</option>
                                <option value="Drip irrigation">Drip irrigation</option>
                                <option value="Flood irrigation">Flood irrigation</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Is the plantation protected by fencing?</label>
                            <select className="beast-input" name="is_the_plantation_protected_by_fencing" value={formData.is_the_plantation_protected_by_fencing} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        {formData.is_the_plantation_protected_by_fencing === 'Yes' && (
                            <div className="form-group animate-slide-up">
                                <label>Upload photograph of the fencings</label>
                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', marginBottom: '10px', fontStyle: 'italic' }}>
                                    Accepted Formats: <span style={{ color: '#ffab40' }}>JPEG, JPG, PNG, PDF</span> only
                                </p>
                                <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={handleFileChange} style={{ display: 'none' }} id="fencing-upload" />
                                <label htmlFor="fencing-upload" className="glass" style={{ display: 'block', padding: '20px', textAlign: 'center', cursor: 'pointer', border: '1px dashed #ffab40' }}>
                                    {photoPreview ? (
                                        photoPreview.includes('flaticon.com') ? (
                                            <div style={{ textAlign: 'center' }}>
                                                <span style={{ fontSize: '2.5rem' }}>📄</span>
                                                <p style={{ color: '#ffab40', marginTop: '5px' }}>PDF Selected</p>
                                            </div>
                                        ) : (
                                            <img src={photoPreview} style={{ width: '100px', borderRadius: '5px' }} alt="Preview" />
                                        )
                                    ) : '📸 CLICK TO UPLOAD PHOTO'}
                                </label>
                            </div>
                        )}

                        <div className="form-group">
                            <label>Is antifungal or anti-termite treatment applied in your field?</label>
                            <select className="beast-input" name="is_antifungal_or_anti_termite_treatment_applied_in_your_field" value={formData.is_antifungal_or_anti_termite_treatment_applied_in_your_field} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Is bio-manure or FYM applied in your field?</label>
                            <select
                                className="beast-input"
                                name="is_bio_manure_or_fym_applied_in_your_field"
                                value={formData.is_bio_manure_or_fym_applied_in_your_field}
                                onChange={handleChange}
                            >
                                <option value="">-- Select --</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Frequency of cleaning operations being done on the farm?</label>
                            <select
                                className="beast-input"
                                name="frequency_of_cleaning_operations_being_done_on_the_farm"
                                value={formData.frequency_of_cleaning_operations_being_done_on_the_farm}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Frequency --</option>
                                <option value="Monthly">Monthly</option>
                                <option value="Quarterly">Quarterly</option>
                                <option value="Half-yearly">Half-yearly</option>
                                <option value="Annually">Annually</option>
                                <option value="Never">Never</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Have you noticed any pests or diseases on the plants?</label>
                            <input className="beast-input" name="have_you_noticed_any_pests_or_diseases_on_the_plants" value={formData.have_you_noticed_any_pests_or_diseases_on_the_plants} onChange={handleChange} />
                        </div>

                        <div className="form-group">
                            <label>If pests noticed, what measures have been taken to manage?</label>
                            <textarea className="beast-input" name="if_pests_noticed_what_measures_have_been_taken_to_manage" value={formData.if_pests_noticed_what_measures_have_been_taken_to_manage} onChange={handleChange} rows="2"></textarea>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" className="beast-btn glass" style={{ flex: 1 }} onClick={() => setStep(2)}>Back</button>
                            <button type="button" className="beast-btn" style={{ flex: 2, border: '1px solid #ffab40', color: '#ffab40' }} onClick={() => setStep(4)}>Next: Socio-Economic 👉</button>
                        </div>
                    </div>
                )}

                {/* STEP 4: SOCIO-ECONOMIC & GENDER */}
                {step === 4 && (
                    <div className="fade-in">
                        <h4 style={{ color: '#ffab40', marginBottom: '20px' }}>4. Socio-Economic & Gender Impact</h4>

                        <div className="form-group">
                            <label>Does your household currently have access to basic services?</label>
                            <div className="glass" style={{ padding: '15px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)' }}>
                                {['Safe drinking water source', 'Toilet / sanitation facility', 'Electricity connection', 'Primary health facility', 'Primary school'].map(service => (
                                    <label key={service} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                        <input
                                            type="checkbox"
                                            value={service}
                                            checked={formData.does_your_household_currently_have_access_to_basic_services?.includes(service)}
                                            onChange={(e) => handleCheckboxChange(e, 'does_your_household_currently_have_access_to_basic_services')}
                                            style={{ width: '18px', height: '18px', accentColor: '#ffab40' }}
                                        />
                                        {service}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Has your household earned any income from this land?</label>
                            <div className="glass" style={{ padding: '15px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)' }}>
                                {['No, trees have not started producing yet', 'Yes, from intercropping', 'Yes, from selling fruits, timber or other produce'].map(income => (
                                    <label key={income} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                        <input
                                            type="checkbox"
                                            value={income}
                                            checked={formData.has_your_household_earned_any_income_from_this_land?.includes(income)}
                                            onChange={(e) => handleCheckboxChange(e, 'has_your_household_earned_any_income_from_this_land')}
                                            style={{ width: '18px', height: '18px', accentColor: '#ffab40' }}
                                        />
                                        {income}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Income increase through intercropping (INR annually)?</label>
                            <select
                                className="beast-input"
                                name="how_much_annual_income_increase_occurred_through_intercropping"
                                value={formData.how_much_annual_income_increase_occurred_through_intercropping}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Range --</option>
                                <option value="0">0</option>
                                <option value="0-5000">0-5000</option>
                                <option value="5001-10,000">5001-10,000</option>
                                <option value="10,001-15,000">10,001-15,000</option>
                                <option value="15,001-20,000">15,001-20,000</option>
                                <option value="20,001-40,000">20,001-40,000</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Income increase through selling fruits/timber (INR annually)?</label>
                            <select
                                className="beast-input"
                                name="how_much_annual_income_increase_occurred_through_selling_produce"
                                value={formData.how_much_annual_income_increase_occurred_through_selling_produce}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Range --</option>
                                <option value="0">0</option>
                                <option value="0-5000">0-5000</option>
                                <option value="5001-10,000">5001-10,000</option>
                                <option value="10,001-15,000">10,001-15,000</option>
                                <option value="15,001-20,000">15,001-20,000</option>
                                <option value="20,001-40,000">20,001-40,000</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Do you consider these trees as a long-term financial asset?</label>
                            <select className="beast-input" name="do_you_consider_these_trees_as_a_long_term_financial_asset" value={formData.do_you_consider_these_trees_as_a_long_term_financial_asset} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Which activities related to plantation are done by women?</label>
                            <div className="glass" style={{ padding: '15px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)' }}>
                                {['Planting', 'Watering', 'Weeding', 'Manure application', 'Protection', 'Harvesting', 'Selling'].map(activity => (
                                    <label key={activity} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                        <input
                                            type="checkbox"
                                            value={activity}
                                            checked={formData.which_activities_related_to_plantation_are_done_by_women?.includes(activity)}
                                            onChange={(e) => handleCheckboxChange(e, 'which_activities_related_to_plantation_are_done_by_women')}
                                            style={{ width: '18px', height: '18px', accentColor: '#ffab40' }}
                                        />
                                        {activity}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Who usually attends project meetings or training programs?</label>
                            <select className="beast-input" name="who_usually_attends_project_meetings_or_training_programs" value={formData.who_usually_attends_project_meetings_or_training_programs} onChange={handleChange}>
                                <option value="">-- Select --</option>
                                <option value="Mostly men">Mostly men</option>
                                <option value="Mostly women">Mostly women</option>
                                <option value="Both equally">Both equally</option>
                                <option value="No one">No one</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Who mainly decided which tree species to plant?</label>
                            <select className="beast-input" name="who_mainly_decided_which_tree_species_to_plant" value={formData.who_mainly_decided_which_tree_species_to_plant} onChange={handleChange}>
                                <option value="">-- Select --</option>
                                <option value="Mostly men">Mostly men</option>
                                <option value="Mostly women">Mostly women</option>
                                <option value="Both equally">Both equally</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Who manages/decides how the income from plantation is used?</label>
                            <select className="beast-input" name="who_manages_or_decide_how_the_income_from_plantation_is_used" value={formData.who_manages_or_decide_how_the_income_from_plantation_is_used} onChange={handleChange}>
                                <option value="">-- Select --</option>
                                <option value="Mostly men">Mostly men</option>
                                <option value="Mostly women">Mostly women</option>
                                <option value="Both equally">Both equally</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Have you attended any training or capacity building workshop related to plantation maintenance?</label>
                            <select className="beast-input" name="have_you_attended_any_training_or_capacity_building_workshop" value={formData.have_you_attended_any_training_or_capacity_building_workshop} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" className="beast-btn glass" style={{ flex: 1 }} onClick={() => setStep(3)}>Back</button>
                            <button type="button" className="beast-btn" style={{ flex: 2, border: '1px solid #ffab40', color: '#ffab40' }} onClick={() => setStep(5)}>Next: Environment & Feedback 👉</button>
                        </div>
                    </div>
                )}

                {/* STEP 5: ENVIRONMENT & FINAL SATISFACTION */}
                {step === 5 && (
                    <div className="fade-in">
                        <h4 style={{ color: '#ffab40', marginBottom: '20px' }}>5. Environment & Feedback</h4>

                        <div className="form-group">
                            <label>After plantation, has there been less soil run-off or erosion?</label>
                            <select className="beast-input" name="after_plantation_has_there_been_less_soil_run_off" value={formData.after_plantation_has_there_been_less_soil_run_off} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Do you feel soil quality or moisture in land has improved?</label>
                            <select className="beast-input" name="do_you_feel_soil_quality_or_moisture_in_land_has_improved" value={formData.do_you_feel_soil_quality_or_moisture_in_land_has_improved} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Have you seen more birds, bees, butterflies after plantation?</label>
                            <select className="beast-input" name="have_you_seen_more_birds_bees_butterflies_in_this_area" value={formData.have_you_seen_more_birds_bees_butterflies_in_this_area} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Have any new natural or native species grown on their own?</label>
                            <select className="beast-input" name="have_any_new_natural_or_native_species_grown_on_their_own" value={formData.have_any_new_natural_or_native_species_grown_on_their_own} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Did your farmland have invasive alien plant species before?</label>
                            <select className="beast-input" name="did_your_farmland_have_invasive_alien_plant_species_before" value={formData.did_your_farmland_have_invasive_alien_plant_species_before} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Did project activities help to reduce invasive species?</label>
                            <select className="beast-input" name="did_project_activities_help_to_reduce_invasive_species" value={formData.did_project_activities_help_to_reduce_invasive_species} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Do the trees help protect crops during extreme weather?</label>
                            <select className="beast-input" name="do_the_trees_help_protect_crops_during_extreme_weather" value={formData.do_the_trees_help_protect_crops_during_extreme_weather} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Income generated from biodiversity-related activities?</label>
                            <div className="glass" style={{ padding: '15px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)' }}>
                                {['Tree produce', 'NTFPs', 'Agroforestry products', 'Nursery activities', 'No income generated from any of the above'].map(activity => (
                                    <label key={activity} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                        <input
                                            type="checkbox"
                                            value={activity}
                                            checked={formData.has_income_been_generated_from_biodiversity_related_activities?.includes(activity)}
                                            onChange={(e) => handleCheckboxChange(e, 'has_income_been_generated_from_biodiversity_related_activities')}
                                            style={{ width: '18px', height: '18px', accentColor: '#ffab40' }}
                                        />
                                        {activity}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>How much income is generated (INR annually)?</label>
                            <select
                                className="beast-input"
                                name="how_much_income_is_generated_annually_from_biodiversity"
                                value={formData.how_much_income_is_generated_annually_from_biodiversity}
                                onChange={handleChange}
                            >
                                <option value="">-- Select Range --</option>
                                <option value="0">0</option>
                                <option value="0-5000">0-5000</option>
                                <option value="5001-10,000">5001-10,000</option>
                                <option value="10,001-15,000">10,001-15,000</option>
                                <option value="15,001-20,000">15,001-20,000</option>
                                <option value="20,001-40,000">20,001-40,000</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Percentage of your land under plantation</label>
                            <input type="number" step="0.01" className="beast-input" name="percentage_of_your_land_under_plantation" value={formData.percentage_of_your_land_under_plantation} onChange={handleChange} />
                        </div>

                        <div className="form-group">
                            <label>Are there any women Self-Help Groups (SHGs) in your village?</label>
                            <select className="beast-input" name="are_there_any_women_self_help_groups_shgs_in_your_village" value={formData.are_there_any_women_self_help_groups_shgs_in_your_village} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                                <option value="Don't know">Don't know</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>How active are these SHGs?</label>
                            <select className="beast-input" name="how_active_are_these_shgs" value={formData.how_active_are_these_shgs} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Very active">Very active</option>
                                <option value="Somewhat active">Somewhat active</option>
                                <option value="Not active">Not active</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Are SHGs involved in any plantation-related work? (Select all that apply)</label>
                            <div className="glass" style={{ padding: '15px', borderRadius: '10px', background: 'rgba(255, 255, 255, 0.05)' }}>
                                {['Nursery raising', 'Plantation work', 'Maintenance activities', 'Compost or bio-input preparation', 'Processing or value addition', 'Other', 'Not involved'].map(role => (
                                    <label key={role} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', fontSize: '0.9rem' }}>
                                        <input
                                            type="checkbox"
                                            value={role}
                                            checked={formData.are_shgs_involved_in_any_plantation_related_work?.includes(role)}
                                            onChange={(e) => handleCheckboxChange(e, 'are_shgs_involved_in_any_plantation_related_work')}
                                            style={{ width: '18px', height: '18px', accentColor: '#ffab40' }}
                                        />
                                        {role}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>SHGs interested in future plantation livelihood activities?</label>
                            <select className="beast-input" name="shgs_interested_in_future_plantation_livelihood_activities" value={formData.shgs_interested_in_future_plantation_livelihood_activities} onChange={handleChange}>
                                <option value="">Select</option>
                                <option value="Yes">Yes</option>
                                <option value="No">No</option>
                                <option value="Not sure">Not sure</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Overall, how satisfied are you with this plantation?</label>
                            <select className="beast-input" name="overall_how_satisfied_are_you_with_this_plantation" value={formData.overall_how_satisfied_are_you_with_this_plantation} onChange={handleChange} required>
                                <option value="">-- Rate Satisfaction --</option>
                                <option value="Very Satisfied">Very Satisfied</option>
                                <option value="Satisfied">Satisfied</option>
                                <option value="Neutral">Neutral</option>
                                <option value="Dissatisfied">Dissatisfied</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>What are the main problems you are facing with this plantation?</label>
                            <textarea className="beast-input" name="what_are_the_main_problems_you_are_facing_with_this_plantation" value={formData.what_are_the_main_problems_you_are_facing_with_this_plantation} onChange={handleChange} rows="3"></textarea>
                        </div>

                        <div className="form-group">
                            <label>What kind of support do you need from the project team?</label>
                            <textarea className="beast-input" name="what_kind_of_support_do_you_need_from_the_project_team" value={formData.what_kind_of_support_do_you_need_from_the_project_team} onChange={handleChange} rows="3"></textarea>
                        </div>

                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button type="button" className="beast-btn glass" style={{ flex: 1 }} onClick={() => setStep(4)}>Back</button>
                            <button type="submit" disabled={loading} className="beast-btn" style={{ flex: 2, background: '#ffab40', color: 'black' }}>
                                {loading ? 'SUBMITTING...' : '🚀 FINISH & SUBMIT'}
                            </button>
                        </div>
                    </div>
                )}

            </form>
        </div>
    )
}

export default MonitoringSurveyForm
