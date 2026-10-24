import React, { useState, useEffect } from 'react'
import { useNavigate, useParams, useLocation } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import * as locationCache from '../utils/locationCache'
import { isOnline, addToQueue } from '../utils/offlineQueue'
import { compressImage } from '../utils/imageCompressor'
import { getHighAccuracyGPS } from '../utils/gpsHelper'
import { MapContainer, TileLayer, Polygon, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import '../styles/LandParcelForm.css'
import { convertGCSUrl } from '../utils/urlHelper'

// Fix for Leaflet default icon issue in React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Component to auto-center map when points change
const ChangeView = ({ center, zoom }) => {
    const map = useMap();
    map.setView(center, zoom);
    return null;
}

// Helper function to calculate polygon area in hectares from GPS coordinates
const calculatePolygonArea = (latitudes, longitudes) => {
    if (!latitudes || !longitudes || latitudes.length < 3) return 0;

    const numPoints = latitudes.length;
    let area = 0;

    // Convert to radians and calculate area using spherical excess formula
    const toRadians = (deg) => deg * Math.PI / 180;
    const R = 6371000; // Earth's radius in meters

    for (let i = 0; i < numPoints; i++) {
        const j = (i + 1) % numPoints;
        const lat1 = parseFloat(latitudes[i]);
        const lon1 = parseFloat(longitudes[i]);
        const lat2 = parseFloat(latitudes[j]);
        const lon2 = parseFloat(longitudes[j]);

        area += toRadians(lon2 - lon1) * (2 + Math.sin(toRadians(lat1)) + Math.sin(toRadians(lat2)));
    }

    area = Math.abs(area * R * R / 2);

    // Convert square meters to hectares (1 hectare = 10,000 sq meters)
    const hectares = area / 10000;

    return hectares.toFixed(3); // More precision for Hectares
}

const LandParcelForm = () => {
    const navigate = useNavigate()
    const { projectCode } = useParams()
    const { user } = useAuth()
    const [step, setStep] = useState(1)
    const [activeParcelIndex, setActiveParcelIndex] = useState(0) // For sliding interface
    const [loading, setLoading] = useState(false)
    // const [projectCode, setProjectCode] = useState('FCF011') // Default or Select

    // Location Data State
    const [states, setStates] = useState([])
    const [districts, setDistricts] = useState([])
    const [blocks, setBlocks] = useState([])
    const [panchayats, setPanchayats] = useState([])
    const [villages, setVillages] = useState([])

    // Manual Entry Toggle State (Hybrid System)
    const [manualEntry, setManualEntry] = useState({
        district: false,
        block: false,
        grampanchayat: false,
        village: false
    })

    const [formData, setFormData] = useState({
        // Farmer Details
        farmerName: '',
        interviewerName: user?.email || '',
        surveyDate: new Date().toISOString().split('T')[0],

        // Location
        state: '',
        district: '',
        block: '',
        grampanchayat: '',
        village: '',

        // Project
        projectCode: projectCode || '',
        interventionAreaType: '', // Start empty to force selection
        plotSize: '',
        plantationYear: '',
        species: '',
        density: '',

        // IP Name
        ipName: '',

        // Irrigation Details
        nearestWaterSource: '',
        sourceOfIrrigation: '',
        waterSourceGeocoordinates: ''
    })

    const [landParcels, setLandParcels] = useState([
        {
            id: 1,
            parcelName: '',
            contact: '',
            gender: '',
            areaInHectares: '',
            khataNum: '',
            plotNum: '',
            coordinates: { latitude: [], longitude: [] },
            farmerPhoto: null,
            farmerPhotoPreview: null,
            aadharCard: null,
            aadharCardPreview: null,
            agreement: null,
            agreementPreview: null,
            landCoverDocument: null,
            landCoverDocumentPreview: null,
            kmlFile: null,
            kmlPreview: null,
            inputMethod: 'manual', // Default method
            sameGeometry: '' // '' = N/A (first parcel), 'same' or 'different' for subsequent
        }
    ])

    // Codes for API fetching (IDs)
    const [codes, setCodes] = useState({
        state: '',
        district: '',
        block: '',
        panchayat: '',
        village: ''
    })

    const [errors, setErrors] = useState({})

    // Security states
    const [previewUrl, setPreviewUrl] = useState(null)
    const [isPreviewOpen, setIsPreviewOpen] = useState(false)
    const [previewTitle, setPreviewTitle] = useState('')

    // --- EDIT MODE LOGIC ---
    const location = useLocation()
    const { editMode, farmerId } = location.state || {}

    useEffect(() => {
        if (editMode && farmerId) {
            setLoading(true)
            const loadFarmerData = async () => {
                try {
                    const res = await api.getFarmerById(farmerId)
                    if (res.data.success) {
                        const f = res.data.farmer

                        // Populate Form Data
                        setFormData(prev => ({
                            ...prev,
                            farmerName: f.farmer_name || f.farmerName || '',
                            contact: f.contact || '',
                            gender: f.gender || '',
                            state: f.state || '',
                            district: f.district || '',
                            village: f.village || '',
                            block: f.block || '',
                            grampanchayat: f.grampanchayat || f.gramPanchayat || '',
                            projectCode: f.project_code || f.projectCode || '',
                            interviewerName: f.interviewer_name || f.interviewerName || '',
                            interventionAreaType: f.intervention_area_type || f.interventionAreaType || 'New Plantation',
                            plotSize: f.plantation_details?.plot_size_ha || f.plantationDetails?.plotSizeHa || '',
                            plantationYear: f.plantation_details?.plantation_year || f.plantationDetails?.plantationYear || '',
                            species: f.plantation_details?.species || '',
                            density: f.plantation_details?.density || '',
                            ipName: f.ip_name || f.ipName || '',
                            nearestWaterSource: f.nearest_water_source || f.nearestWaterSource || f.nearest_irrigation_source || (f.landParcels?.[0]?.nearest_irrigation_source) || '',
                            sourceOfIrrigation: f.source_of_irrigation || f.sourceOfIrrigation || f.what_is_the_source_of_irrigation_on_your_farm || (f.landParcels?.[0]?.source_of_irrigation) || '',
                            waterSourceGeocoordinates: f.water_source_geocoordinates || f.waterSourceGeocoordinates || (f.landParcels?.[0]?.water_source_geocoordinates) || (f.landParcels?.[0]?.waterSourceGeocoordinates) || ''
                        }))

                        // Set Codes for Location Dropdowns
                        // Note: matches by Name might be safer if IDs differ, but assuming standard flow
                        // For now we set the TEXT values in formData which drives the UI display in Hybrid mode
                        // If we want dropdowns to pre-select, we need to find IDs matching names. 
                        // This is complex without reverse lookup.
                        // STRATEGY: Switch to "Manual" mode for pre-filled data to ensure it displays correctly!
                        setManualEntry({ district: true, block: true, grampanchayat: true, village: true })

                        // Populate Land Parcels
                        const rawParcels = f.land_parcels || f.landParcels || []
                        if (rawParcels.length > 0) {
                            const parsedParcels = rawParcels.map(p => {
                                let latList = [], lngList = []
                                try {
                                    // Robust geometry check
                                    const geometryData = p.geometry || p.geom || p.landGeometry;
                                    const geo = typeof geometryData === 'string' ? JSON.parse(geometryData) : geometryData;

                                    if (geo && geo.type === 'Polygon' && geo.coordinates && geo.coordinates[0]) {
                                        geo.coordinates[0].forEach(coord => {
                                            lngList.push(coord[0])
                                            latList.push(coord[1])
                                        })
                                    } else if (geo && geo.type === 'Point') {
                                        lngList.push(geo.coordinates[0])
                                        latList.push(geo.coordinates[1])
                                    }
                                } catch (e) {
                                    console.error("Coordinate parse error:", e);
                                }
                                // Determine land cover document preview (GCS path → signed URL or direct URL)
                                const landCoverPath = p.land_cover_document_path || p.landCoverDoc || null;
                                let landCoverPreview = null;
                                if (landCoverPath) {
                                    // If it's already a full https URL, use directly; otherwise treat as GCS path
                                    landCoverPreview = landCoverPath.startsWith('http')
                                        ? landCoverPath
                                        : `https://storage.googleapis.com/onboarding_tools_data/${landCoverPath}`;
                                }

                                return {
                                    id: p.id || Date.now() + Math.random(),
                                    dbId: p.dbId || p.id || null,         // real DB row id for matching
                                    farmer_id: p.farmer_id || p.farmerId || null, // LP-format child id e.g. FCF048-LP229-F1
                                    parcelName: p.parcel_name || p.parcelName || '',
                                    areaInHectares: p.area_in_hectares || p.areaInHectares || p.area_ha || p.total_area || p.area_in_acres || p.areaInAcres || '',
                                    area_in_hectares: p.area_in_hectares || p.areaInHectares || '',
                                    khataNum: p.khata_num || p.khataNum || '',
                                    plotNum: p.plot_num || p.plotNum || '',
                                    parcel_status: p.parcel_status || p.status || 'Pending',
                                    coordinates: { latitude: latList, longitude: lngList },
                                    farmerPhotoPreview: p.farmerPhoto || p.photo_path || null,
                                    aadharCardPreview: p.aadharCard || p.aadhar_path || null,
                                    agreementPreview: p.agreement || p.agreement_path || null,
                                    kmlPreview: p.kml_path || null,
                                    kmlPolygonGeocordinate: p.kml_polygon_geocordinate || p.kmlPolygonGeocordinate || null,
                                    landCoverDocumentPreview: landCoverPreview,
                                    landCoverDocumentPath: p.land_cover_document_path_raw || p.land_cover_document_path || p.landCoverDoc || null,
                                    // Store raw paths for re-submission without signing issues
                                    farmerPhotoPath: p.photo_path_raw || null,
                                    aadharCardPath: p.aadhar_path_raw || null,
                                    agreementPath: p.agreement_path_raw || null,
                                    kmlPath: p.kml_path_raw || null,
                                    contact: p.contact || f.contact || '',
                                    gender: p.gender || f.gender || '',
                                    farmerPhoto: null,
                                    aadharCard: null,
                                    agreement: null,
                                    landCoverDocument: null,
                                    kmlFile: null
                                }
                            })
                            setLandParcels(parsedParcels)
                        }

                        // Populate Documents (Handled in Land Parcels now)
                    }
                } catch (err) {
                    console.error("Failed to load farmer for editing", err)
                    alert("Failed to load data for editing.")
                } finally {
                    setLoading(false)
                }
            }
            loadFarmerData()
        }
    }, [editMode, farmerId])

    // --- LOCATION FETCHERS (RESTORED & IMPROVED) ---
    // Fetch States
    useEffect(() => {
        const loadStates = async () => {
            try {
                const result = await locationCache.fetchStates(() => api.getStates(projectCode), projectCode)
                setStates(result.data.data || [])
            } catch (err) {
                console.error("Failed to load states:", err)
            }
        }
        loadStates()
    }, [projectCode])

    // Fetch Districts
    useEffect(() => {
        if (codes.state) {
            const loadDistricts = async () => {
                try {
                    const result = await locationCache.fetchDistricts(
                        (stateCode) => api.getDistricts(stateCode, projectCode),
                        codes.state,
                        projectCode
                    )
                    setDistricts(result.data.data || [])
                } catch (err) {
                    console.error("Failed to load districts:", err)
                }
            }
            loadDistricts()
        } else {
            setDistricts([])
        }
    }, [codes.state, projectCode])

    // Fetch Blocks
    useEffect(() => {
        if (codes.district) {
            const loadBlocks = async () => {
                try {
                    const result = await locationCache.fetchBlocks(
                        (distCode) => api.getBlocks(distCode, projectCode),
                        codes.district,
                        projectCode
                    )
                    setBlocks(result.data.data || [])
                } catch (err) {
                    console.error("Failed to load blocks:", err)
                }
            }
            loadBlocks()
        } else {
            setBlocks([])
        }
    }, [codes.district, projectCode])

    // Fetch Panchayats
    useEffect(() => {
        if (codes.block) {
            const loadPanchayats = async () => {
                try {
                    const result = await locationCache.fetchPanchayats(
                        (blockCode) => api.getPanchayats(blockCode, projectCode),
                        codes.block,
                        projectCode
                    )
                    setPanchayats(result.data.data || [])
                } catch (err) {
                    console.error("Failed to load panchayats:", err)
                }
            }
            loadPanchayats()
        } else {
            setPanchayats([])
        }
    }, [codes.block, projectCode])

    // Fetch Villages
    useEffect(() => {
        if (codes.block) {
            const loadVillages = async () => {
                try {
                    const result = await locationCache.fetchVillages(
                        () => api.getVillages(codes.block, projectCode, formData.grampanchayat),
                        codes.block,
                        projectCode,
                        formData.grampanchayat
                    )
                    setVillages(result.data.data || [])
                } catch (err) {
                    console.error("Failed to load villages:", err)
                }
            }
            loadVillages()
        } else {
            setVillages([])
        }
    }, [codes.block, projectCode, formData.grampanchayat])

    // --- RE-HYDRATION LOGIC FOR EDIT MODE (Mapping Names back to IDs) ---
    useEffect(() => {
        if (editMode && states.length > 0 && formData.state && !codes.state) {
            const found = states.find(s => s.name === formData.state)
            if (found) setCodes(prev => ({ ...prev, state: found.id }))
        }
    }, [editMode, states, formData.state])

    useEffect(() => {
        if (editMode && districts.length > 0 && formData.district && !codes.district) {
            const found = districts.find(d => d.name === formData.district)
            if (found) setCodes(prev => ({ ...prev, district: found.id }))
        }
    }, [editMode, districts, formData.district])

    useEffect(() => {
        if (editMode && blocks.length > 0 && formData.block && !codes.block) {
            const found = blocks.find(b => b.name === formData.block)
            if (found) setCodes(prev => ({ ...prev, block: found.id }))
        }
    }, [editMode, blocks, formData.block])

    useEffect(() => {
        if (editMode && panchayats.length > 0 && formData.grampanchayat && !codes.panchayat) {
            const found = panchayats.find(p => p.name === formData.grampanchayat)
            if (found) setCodes(prev => ({ ...prev, panchayat: found.id }))
        }
    }, [editMode, panchayats, formData.grampanchayat])

    useEffect(() => {
        if (editMode && villages.length > 0 && formData.village && !codes.village) {
            const found = villages.find(v => v.name === formData.village)
            if (found) setCodes(prev => ({ ...prev, village: found.id }))
        }
    }, [editMode, villages, formData.village])

    const handleChange = (e) => {
        const { name, value } = e.target

        // Clear error when user starts typing
        if (errors[name]) {
            setErrors(prev => ({ ...prev, [name]: '' }))
        }

        setFormData(prev => ({ ...prev, [name]: value }))
    }

    const handleLocationChange = (e) => {
        const { name, value } = e.target
        const selectedOption = e.target.options[e.target.selectedIndex]
        const text = selectedOption?.text || ''

        if (name === 'state') {
            setCodes({ state: value, district: '', block: '', panchayat: '', village: '' })
            setFormData(prev => ({ ...prev, state: text, district: '', block: '', grampanchayat: '', village: '' }))
        } else if (name === 'district') {
            setCodes(prev => ({ ...prev, district: value, block: '', panchayat: '', village: '' }))
            setFormData(prev => ({ ...prev, district: text, block: '', grampanchayat: '', village: '' }))
        } else if (name === 'block') {
            setCodes(prev => ({ ...prev, block: value, panchayat: '', village: '' }))
            setFormData(prev => ({ ...prev, block: text, grampanchayat: '', village: '' }))
        } else if (name === 'grampanchayat') {
            setCodes(prev => ({ ...prev, panchayat: value }))
            setFormData(prev => ({ ...prev, grampanchayat: text }))
        } else if (name === 'village') {
            setCodes(prev => ({ ...prev, village: value }))
            setFormData(prev => ({ ...prev, village: text }))
        }
    }

    // Parcel Management
    const addParcel = () => {
        setLandParcels([...landParcels, {
            id: Date.now(),
            parcelName: '',
            contact: '',
            gender: '',
            areaInHectares: '',
            khataNum: '',
            plotNum: '',
            coordinates: { latitude: [], longitude: [] },
            farmerPhoto: null,
            farmerPhotoPreview: null,
            aadharCard: null,
            aadharCardPreview: null,
            agreement: null,
            agreementPreview: null,
            landCoverDocument: null,
            landCoverDocumentPreview: null,
            kmlFile: null,
            kmlPreview: null,
            inputMethod: 'manual'
        }])
    }

    const removeParcel = (id) => {
        if (landParcels.length > 1) {
            setLandParcels(landParcels.filter(p => p.id !== id))
        }
    }

    const handleParcelChange = (id, field, value) => {
        setLandParcels(prevParcels => prevParcels.map(p => {
            if (p.id === id) {
                const updated = { ...p, [field]: value };
                // Keep area_in_hectares and areaInHectares in sync
                if (field === 'areaInHectares') updated.area_in_hectares = value;
                if (field === 'area_in_hectares') updated.areaInHectares = value;
                return updated;
            }
            return p
        }))
    }

    const [capturingGps, setCapturingGps] = useState(null) // Tracks which parcel is capturing
    const [capturingWaterGps, setCapturingWaterGps] = useState(false)

    const captureWaterSourceGPS = async () => {
        setCapturingWaterGps(true)
        try {
            const pos = await getHighAccuracyGPS(5, 10000)
            const lat = pos.coords.latitude.toFixed(6)
            const lng = pos.coords.longitude.toFixed(6)
            setFormData(prev => ({ ...prev, waterSourceGeocoordinates: `${lat}, ${lng}` }))
        } catch (err) {
            console.error('Failed to capture water source GPS:', err)
            alert('Failed to capture GPS: ' + (err.message || 'Please enable GPS access'))
        } finally {
            setCapturingWaterGps(false)
        }
    }

    const captureGPS = async (id) => {
        setCapturingGps(id)

        try {
            const pos = await getHighAccuracyGPS(5, 10000) // 5m target, 10초 timeout
            const lat = pos.coords.latitude.toFixed(6)
            const lng = pos.coords.longitude.toFixed(6)
            const accuracy = pos.coords.accuracy.toFixed(1)

            setLandParcels(prevParcels => prevParcels.map(p => {
                if (p.id === id) {
                    const newLatitudes = [...p.coordinates.latitude, lat];
                    const newLongitudes = [...p.coordinates.longitude, lng];

                    return {
                        ...p,
                        coordinates: {
                            latitude: newLatitudes,
                            longitude: newLongitudes
                        }
                        // Area is kept manual, not auto-calculated here
                    }
                }
                return p
            }))
            setCapturingGps(null)
            alert(`✓ Point Captured! (Accuracy: ${accuracy}m)`)
        } catch (err) {
            setCapturingGps(null)
            alert("Error capturing GPS: " + err.message)
        }
    }

    const validateStep1 = () => {
        const required = ['farmerName', 'state', 'district', 'block', 'grampanchayat', 'village', 'interventionAreaType']
        for (const field of required) {
            if (!formData[field]) {
                alert(`⚠️ Please fill "${field.replace(/([A-Z])/g, ' $1')}" before moving to the next step.`)
                return false
            }
        }

        // Farmer Name Authentication / Validation
        const bannedNames = ['integrator', 'integrater', 'test', 'demo', 'asdf', 'unknown', 'system', 'admin', 'operator'];
        const playerName = formData.farmerName.toLowerCase().trim();

        if (playerName.length < 3) {
            setErrors(prev => ({ ...prev, farmerName: "Name is too short. Please enter an authentic full name." }));
            return false;
        }

        if (bannedNames.some(banned => playerName.includes(banned))) {
            setErrors(prev => ({ ...prev, farmerName: "Invalid name! Please enter the actual farmer name (no system names)." }));
            return false;
        }

        // Allow letters, numbers, spaces, commas, underscores, and hyphens
        if (/[^a-zA-Z0-9\s,_\-]/.test(formData.farmerName)) {
            setErrors(prev => ({ ...prev, farmerName: "Only letters, numbers, spaces, commas, underscores, and hyphens are allowed." }));
            return false;
        }

        if (formData.interventionAreaType === 'Existing') {
            if (!formData.plotSize || !formData.plantationYear || !formData.species || !formData.density) {
                alert("⚠️ Please fill all Plantation Details for 'Existing' type.")
                return false
            }
        }

        setStep(2)
        return true
    }

    const validateParcel = (index) => {
        const parcel = landParcels[index]
        // Parcel Name is no longer mandatory as requested
        // if (!parcel.parcelName) { alert("⚠️ Parcel Name is required."); return false; }
        if (!parcel.areaInHectares) { alert("⚠️ Area in Hectares is required."); return false; }
        if (!parcel.khataNum) { alert("⚠️ Khata Number is required."); return false; }
        if (!parcel.plotNum) { alert("⚠️ Plot Number is required."); return false; }
        // Mobile Number is now optional as requested
        if (parcel.contact && parcel.contact.length !== 10) { alert("⚠️ Mobile Number must be 10 digits if provided."); return false; }
        if (!parcel.gender) { alert("⚠️ Gender is required for this parcel."); return false; }
        // Coordinate validation removed as requested
        /*
        if (parcel.coordinates.latitude.length === 0 || (!parcel.coordinates.latitude[0] && !parcel.coordinates.longitude[0])) {
            alert(`⚠️ Please manually enter at least 1 coordinate or capture GPS points for "${parcel.parcelName}".`)
            return false
        }
        */
        // Mobile number validation removed - any value accepted
        // if (!formData.contact) { alert("⚠️ Mobile Number is required."); return false; }
        // if (!/^[6-9]\d{9}$/.test(formData.contact)) {
        //     alert("⚠️ Mobile number must be exactly 10 digits and start with 6, 7, 8, or 9.")
        //     return false
        // }
        if (!parcel.farmerPhoto && !parcel.farmerPhotoPreview) { alert("⚠️ Farmer Photo is required for parcel."); return false; }
        if (!parcel.aadharCard && !parcel.aadharCardPreview) { alert("⚠️ Aadhar Card is required for parcel."); return false; }
        if (!parcel.agreement && !parcel.agreementPreview) { alert("⚠️ Signed Agreement is required for parcel."); return false; }
        if (!parcel.landCoverDocument && !parcel.landCoverDocumentPreview) { alert("⚠️ Land Ownership Document is required for parcel."); return false; }
        return true
    }

    const handleNextParcelStep = () => {
        if (!validateParcel(activeParcelIndex)) return

        if (activeParcelIndex < landParcels.length - 1) {
            setActiveParcelIndex(activeParcelIndex + 1)
        } else {
            setStep(3)
        }
    }

    const handleBackParcelStep = () => {
        if (activeParcelIndex > 0) {
            setActiveParcelIndex(activeParcelIndex - 1)
        } else {
            setStep(1)
        }
    }

    const addNewParcelSlide = () => {
        if (!validateParcel(activeParcelIndex)) return

        const newId = Date.now()
        setLandParcels([...landParcels, {
            id: newId,
            parcelName: '',
            contact: '',
            gender: '',
            areaInHectares: '',
            khataNum: '',
            plotNum: '',
            coordinates: { latitude: [], longitude: [] },
            farmerPhoto: null,
            farmerPhotoPreview: null,
            aadharCard: null,
            aadharCardPreview: null,
            agreement: null,
            agreementPreview: null,
            landCoverDocument: null,
            landCoverDocumentPreview: null,
            kmlFile: null,
            kmlPreview: null,
            inputMethod: 'manual',
            sameGeometry: '' // Needs selection by user for parcels after the first
        }])
        setActiveParcelIndex(landParcels.length) // Move to the newly added parcel
    }

    const handleParcelFileChange = async (id, docType, e) => {
        const file = e.target.files[0]
        if (file) {
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
            if (!allowedTypes.includes(file.type)) {
                alert('Only JPEG, JPG, PNG, and PDF files are allowed')
                e.target.value = ''
                return
            }

            // Document size restriction (e.g., 5MB)
            const MAX_DOC_SIZE = 5 * 1024 * 1024; // 5MB
            if (file.size > MAX_DOC_SIZE) {
                alert(`⚠️ Document too large! Maximum allowed size is 5MB. Current file: ${(file.size / (1024 * 1024)).toFixed(2)}MB`);
                e.target.value = '';
                return;
            }

            let finalFile = file
            if (file.type.startsWith('image/')) {
                finalFile = await compressImage(file)
            }

            let preview = ''
            if (file.type === 'application/pdf') {
                preview = 'https://cdn-icons-png.flaticon.com/512/337/337946.png'
            } else {
                preview = URL.createObjectURL(finalFile)
            }

            const updatedParcels = landParcels.map(p => {
                if (p.id === id) {
                    return { ...p, [docType]: finalFile, [`${docType}Preview`]: preview }
                }
                return p
            })
            setLandParcels(updatedParcels)
        }
    }

    // Parse KML file to extract lat/lng coordinates
    const parseKMLFile = (file, parcelId) => {
        const reader = new FileReader()
        reader.onload = (e) => {
            try {
                const parser = new DOMParser()
                const kmlDoc = parser.parseFromString(e.target.result, 'application/xml')
                const coordinates = kmlDoc.getElementsByTagName('coordinates')
                const latList = []
                const lngList = []
                for (let i = 0; i < coordinates.length; i++) {
                    const raw = coordinates[i].textContent.trim()
                    const pairs = raw.split(/\s+/)
                    pairs.forEach(pair => {
                        const parts = pair.split(',')
                        if (parts.length >= 2) {
                            const lng = parseFloat(parts[0])
                            const lat = parseFloat(parts[1])
                            if (!isNaN(lat) && !isNaN(lng)) {
                                latList.push(lat)
                                lngList.push(lng)
                            }
                        }
                    })
                }
                if (latList.length > 0) {
                    setLandParcels(prev => prev.map(p => {
                        if (p.id === parcelId) {
                            return { ...p, coordinates: { latitude: latList, longitude: lngList }, kmlFile: file, kmlPreview: file.name }
                        }
                        return p
                    }))
                    alert(`✅ KML parsed! ${latList.length} coordinates extracted.`)
                } else {
                    alert('⚠️ No valid coordinates found in KML file.')
                    // Still store the file even if no coords parsed
                    setLandParcels(prev => prev.map(p => {
                        if (p.id === parcelId) return { ...p, kmlFile: file, kmlPreview: file.name }
                        return p
                    }))
                }
            } catch (err) {
                console.error('KML parse error:', err)
                alert('⚠️ Could not parse KML file. File saved but no coordinates extracted.')
                setLandParcels(prev => prev.map(p => {
                    if (p.id === parcelId) return { ...p, kmlFile: file, kmlPreview: file.name }
                    return p
                }))
            }
        }
        reader.readAsText(file)
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)

        // --- FINAL VALIDATION BEFORE SUBMISSION ---
        for (let i = 0; i < landParcels.length; i++) {
            if (!validateParcel(i)) {
                setActiveParcelIndex(i); // Move to the parcel that failed validation
                setStep(2); // Ensure we are on the parcel step
                setLoading(false);
                return;
            }
        }

        // --- OFFLINE HANDLING ---
        if (!isOnline()) {
            console.log('📡 Offline detected. Queueing submission...')
            const offlinePayload = {
                editMode: editMode,
                farmerId: farmerId,
                formData: {
                    ...formData,
                    landParcels: JSON.stringify(landParcels.map(({ farmerPhoto, farmerPhotoPreview, aadharCard, aadharCardPreview, agreement, agreementPreview, landCoverDocument, landCoverDocumentPreview, ...rest }) => rest)),
                    submittedBy: user?.email || 'unknown'
                },
                files: {
                    // Store parcel documents in an array structure
                    parcelDocuments: landParcels.map((p, index) => ({ id: p.id, index, farmerPhoto: p.farmerPhoto, aadharCard: p.aadharCard, agreement: p.agreement, landCoverDocument: p.landCoverDocument }))
                }
            }

            try {
                const result = await addToQueue(offlinePayload)
                if (result.success) {
                    alert('📡 Offline: Survey saved locally. It will auto-sync when internet returns!')
                    navigate('/land/dashboard')
                } else {
                    throw new Error(result.error)
                }
            } catch (err) {
                alert('Failed to save offline: ' + err.message)
            } finally {
                setLoading(false)
            }
            return
        }

        const submitData = new FormData()

        // Append all text fields
        Object.keys(formData).forEach(key => submitData.append(key, formData[key]))

        // Append Land Parcels as JSON string (excluding File objects)
        const cleanLandParcels = landParcels.map(({ farmerPhoto, farmerPhotoPreview, aadharCard, aadharCardPreview, agreement, agreementPreview, landCoverDocument, landCoverDocumentPreview, ...rest }) => ({
            ...rest,
            // Ensure individual parcel area is always explicitly set (both formats for backend)
            areaInHectares: rest.areaInHectares || rest.area_in_hectares || '',
            area_in_hectares: rest.areaInHectares || rest.area_in_hectares || '',
            // Water source fields from form level
            nearestIrrigationSource: formData.nearestWaterSource,
            nearest_irrigation_source: formData.nearestWaterSource,
            source_of_irrigation: formData.sourceOfIrrigation,
            waterSourceGeocoordinates: formData.waterSourceGeocoordinates,
            water_source_geocoordinates: formData.waterSourceGeocoordinates,
        }));
        submitData.append('landParcels', JSON.stringify(cleanLandParcels))

        // Append Parcel Documents
        landParcels.forEach((parcel, index) => {
            if (parcel.farmerPhoto) submitData.append(`photo_${index}`, parcel.farmerPhoto)
            if (parcel.aadharCard) submitData.append(`aadharCard_${index}`, parcel.aadharCard)
            if (parcel.agreement) submitData.append(`agreement_${index}`, parcel.agreement)
            if (parcel.landCoverDocument) submitData.append(`landCoverDocument_${index}`, parcel.landCoverDocument)
            // KML file is no longer sent to backend to optimize speed (only coordinates are sent)
        })

        try {
            // Add submittedBy (email)
            submitData.append('submittedBy', user?.email || 'unknown');

            const res = editMode
                ? await api.updateLandParcel(farmerId, submitData)
                : await api.submitLandParcel(submitData)
            if (res.data.success) {
                alert('✅ Survey Submitted Successfully!')
                navigate('/land/dashboard')
            } else {
                alert('Submission Failed: ' + res.data.message)
            }
        } catch (error) {
            console.error("Submit Error:", error)
            console.error("Error Response Data:", error.response?.data)
            console.error("Error Status:", error.response?.status)
            console.error("Error Message:", error.message)

            const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message
            alert(`Error Submitting Form: ${errorMsg}`)
        } finally {
            setLoading(false)
        }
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
                <button type="button" onClick={() => navigate('/land/dashboard')} className="glass header-back-arrow" >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#64ffda" strokeWidth="3"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
                </button>
                <div className="header-right">
                    <h3 className="logo-text">LAND DATABANK</h3>
                    <p className="step-indicator">Step {step} of 3 • Module 2</p>
                </div>
            </header>

            <form onSubmit={handleSubmit} className="glass animate-slide-up form-container-m3">

                {/* STEP 1: FARMER & EXISTING LOCATION */}
                {step === 1 && (
                    <div className="fade-in">
                        <h4 className="header-title-m3">1. Intervention & Farmer Details</h4>

                        <div className="form-group" style={{ marginBottom: '25px', borderBottom: '1px solid rgba(100, 255, 218, 0.1)', paddingBottom: '15px' }}>
                            <label style={{ color: '#64ffda', fontWeight: 'bold' }}>Intervention Area Type</label>
                            <select className="beast-input" name="interventionAreaType" value={formData.interventionAreaType} onChange={handleChange} required style={{ border: '1px solid #64ffda' }}>
                                <option value="">-- Select Intervention Type --</option>
                                <option value="New Plantation">New Plantation</option>
                                <option value="Existing">Existing</option>
                            </select>
                        </div>

                        {formData.interventionAreaType && (
                            <div className="plantation-details-box animate-slide-up" style={{ marginBottom: '25px' }}>
                                <h4 className="header-title-m3">Plantation Details</h4>
                                <div className="input-grid-2">
                                    <div className="form-group">
                                        <label>Size of plot (HA)</label>
                                        <input type="number" className="beast-input" name="plotSize" value={formData.plotSize} onChange={handleChange} placeholder="e.g. 2.5" />
                                    </div>
                                    <div className="form-group">
                                        <label>Year of Plantation</label>
                                        <input type="number" className="beast-input" name="plantationYear" value={formData.plantationYear} onChange={handleChange} placeholder="e.g. 2023" />
                                    </div>
                                </div>
                                <div className="input-grid-2">
                                    <div className="form-group">
                                        <label>Species</label>
                                        <input className="beast-input" name="species" value={formData.species} onChange={handleChange} placeholder="e.g. Teak" />
                                    </div>
                                    <div className="form-group">
                                        <label>Density of Plantation In 1Ha</label>
                                        <input className="beast-input" name="density" value={formData.density} onChange={handleChange} placeholder="Enter The Number" />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="form-group">
                            <label>Land Parcels Name</label>
                            <input
                                className={`beast-input ${errors.farmerName ? 'input-error' : ''}`}
                                name="farmerName"
                                value={formData.farmerName}
                                onChange={handleChange}
                                required
                                placeholder="eg.-Aman,Suryakant,Akash"
                            />
                            {errors.farmerName && (
                                <div className="beast-error-msg">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                                    {errors.farmerName}
                                </div>
                            )}
                        </div>

                        <div className="form-group">
                            <label>Nearest water source for irrigation</label>
                            <select
                                className="beast-input"
                                name="nearestWaterSource"
                                value={formData.nearestWaterSource || ''}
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
                                name="sourceOfIrrigation"
                                value={formData.sourceOfIrrigation || ''}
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
                            <label>Water Source Geocoordinates</label>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <input
                                    className="beast-input"
                                    name="waterSourceGeocoordinates"
                                    value={formData.waterSourceGeocoordinates || ''}
                                    onChange={handleChange}
                                    placeholder="e.g. 23.123456, 78.123456"
                                    style={{ flex: 1 }}
                                />
                                <button
                                    type="button"
                                    className="glass"
                                    onClick={captureWaterSourceGPS}
                                    disabled={capturingWaterGps}
                                    style={{ padding: '0 14px', whiteSpace: 'nowrap', color: '#64ffda', border: '1px solid #64ffda', cursor: 'pointer', borderRadius: '8px', fontSize: '0.85rem' }}
                                >
                                    {capturingWaterGps ? '🛰️ Capturing...' : '📍 Capture GPS'}
                                </button>
                            </div>
                        </div>

                        {/* IP Name Dropdown */}
                        <div className="form-group" style={{ marginBottom: '20px' }}>
                            <label style={{ color: '#64ffda', fontWeight: 'bold' }}>IP Name</label>
                            <select
                                className="beast-input"
                                name="ipName"
                                value={formData.ipName}
                                onChange={handleChange}
                                style={{ border: '1px solid rgba(100,255,218,0.4)' }}
                            >
                                <option value="">-- Select IP Name --</option>
                                <option value="Soova">Soova</option>
                                <option value="shristi">Shristi</option>
                                <option value="SSSF">SSSF</option>
                                <option value="TDF">TDF</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>



                        <h4 className="header-title-m3 location-details-header">Location Details</h4>
                        <div className="form-group">
                            <label>State</label>
                            <select className="beast-input" name="state" value={codes.state} onChange={handleLocationChange} required>
                                <option value="">Select State</option>
                                {states.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                            </select>
                        </div>
                        <div className="form-group">
                            <div className="hybrid-select-header">
                                <label>District</label>
                                <span onClick={() => {
                                    setManualEntry(p => ({ ...p, district: !p.district }))
                                    setCodes(p => ({ ...p, district: '', block: '', panchayat: '', village: '' }))
                                    setFormData(prev => ({ ...prev, district: '', block: '', grampanchayat: '', village: '' }))
                                }} className="manual-entry-toggle">
                                    {manualEntry.district ? '📋 Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.district ? (
                                <input className="beast-input" name="district" value={formData.district} onChange={handleChange} placeholder="Type District Name" />
                            ) : (
                                <select className="beast-input" name="district" value={codes.district} onChange={handleLocationChange} required disabled={!codes.state}>
                                    <option value="">Select District</option>
                                    {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                </select>
                            )}
                        </div>

                        {/* Hybrid Block */}
                        <div className="form-group">
                            <div className="hybrid-select-header">
                                <label>Block</label>
                                <span onClick={() => {
                                    setManualEntry(p => ({ ...p, block: !p.block }))
                                    setCodes(p => ({ ...p, block: '' }))
                                    setFormData(p => ({ ...p, block: '' }))
                                }} className="manual-entry-toggle">
                                    {manualEntry.block ? '📋 Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.block ? (
                                <input className="beast-input" name="block" value={formData.block} onChange={handleChange} placeholder="Type Block Name" />
                            ) : (
                                <select className="beast-input" name="block" value={codes.block} onChange={handleLocationChange} disabled={!codes.district}>
                                    <option value="">Select Block</option>
                                    {blocks.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                </select>
                            )}
                        </div>

                        {/* Hybrid GP */}
                        <div className="form-group">
                            <div className="hybrid-select-header">
                                <label>Gram Panchayat</label>
                                <span onClick={() => {
                                    setManualEntry(p => ({ ...p, grampanchayat: !p.grampanchayat }))
                                    setCodes(p => ({ ...p, panchayat: '' }))
                                    setFormData(p => ({ ...p, grampanchayat: '' }))
                                }} className="manual-entry-toggle">
                                    {manualEntry.grampanchayat ? '📋 Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.grampanchayat ? (
                                <input className="beast-input" name="grampanchayat" value={formData.grampanchayat} onChange={handleChange} placeholder="Type GP Name" />
                            ) : (
                                <select className="beast-input" name="grampanchayat" value={codes.panchayat} onChange={handleLocationChange} disabled={!codes.block && !manualEntry.block}>
                                    <option value="">Select GP</option>
                                    {panchayats.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            )}
                        </div>

                        {/* Hybrid Village */}
                        <div className="form-group">
                            <div className="hybrid-select-header">
                                <label>Village</label>
                                <span onClick={() => {
                                    setManualEntry(p => ({ ...p, village: !p.village }))
                                    setCodes(p => ({ ...p, village: '' }))
                                    setFormData(p => ({ ...p, village: '' }))
                                }} className="manual-entry-toggle">
                                    {manualEntry.village ? '📋 Select List' : '✍️ Manual'}
                                </span>
                            </div>
                            {manualEntry.village ? (
                                <input className="beast-input" name="village" value={formData.village} onChange={handleChange} placeholder="Type Village Name" />
                            ) : (
                                <select className="beast-input" name="village" value={codes.village} onChange={handleLocationChange} disabled={!codes.block && !manualEntry.block}>
                                    <option value="">Select Village</option>
                                    {villages.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                </select>
                            )}
                        </div>

                        <button type="button" className="beast-btn btn-submit btn-block" onClick={validateStep1}>Next Step 👉</button>
                    </div>
                )}

                {/* STEP 2: LAND PARCELS (SLIDING INTERFACE) */}
                {step === 2 && (
                    <div className="fade-in">
                        <div className="section-header-m3">
                            <div className="header-title-container">
                                <h4 className="header-title-m3">2. Land Parcels</h4>
                                <span className="parcel-count-badge">Parcel {activeParcelIndex + 1} of {landParcels.length}</span>
                            </div>
                            <button type="button" onClick={addNewParcelSlide} className="add-parcel-btn-top">
                                <span>+ Add Another</span>
                            </button>
                        </div>

                        {/* ONLY RENDER THE ACTIVE PARCEL */}
                        {landParcels.map((parcel, index) => (
                            index === activeParcelIndex && (
                                <div key={parcel.id} className="parcel-slide fade-in">
                                    <div className="parcel-card">
                                        <div className="parcel-header">
                                            <h5 className="parcel-title">Plot Details</h5>
                                            {landParcels.length > 1 && (
                                                <button type="button" className="remove-btn" onClick={() => {
                                                    removeParcel(parcel.id)
                                                    setActiveParcelIndex(Math.max(0, activeParcelIndex - 1))
                                                }}>🗑️ Remove</button>
                                            )}
                                        </div>

                                        <div className="form-group">
                                            <label>Farmer Name</label>
                                            <input className="beast-input" placeholder="e.g. Suryakant Patel" value={parcel.parcelName} onChange={(e) => handleParcelChange(parcel.id, 'parcelName', e.target.value)} />
                                        </div>
                                        <div className="form-group">
                                            <label>Mobile Number</label>
                                            <input
                                                className="beast-input"
                                                value={parcel.contact}
                                                onChange={(e) => handleParcelChange(parcel.id, 'contact', e.target.value)}
                                                required
                                                placeholder="10-digit Mobile"
                                                type="tel"
                                                maxLength="10"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label>Gender</label>
                                            <select
                                                className="beast-input"
                                                value={parcel.gender}
                                                onChange={(e) => handleParcelChange(parcel.id, 'gender', e.target.value)}
                                                required
                                            >
                                                <option value="">Select Gender</option>
                                                <option value="Mixed">Prefer Not to Say</option>
                                                <option value="Male">Male</option>
                                                <option value="Female">Female</option>
                                            </select>
                                        </div>

                                        <div className="input-grid-3">
                                            <div className="form-group">
                                                <label>Area in Hectares</label>
                                                <input
                                                    type="number"
                                                    step="any"
                                                    className="beast-input"
                                                    placeholder="Enter Area in HA"
                                                    value={parcel.areaInHectares}
                                                    onChange={(e) => handleParcelChange(parcel.id, 'areaInHectares', e.target.value)}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label>Khata No.</label>
                                                <input className="beast-input" placeholder="123" value={parcel.khataNum} onChange={(e) => handleParcelChange(parcel.id, 'khataNum', e.target.value)} />
                                            </div>
                                            <div className="form-group">
                                                <label>Plot No.</label>
                                                <input className="beast-input" placeholder="456" value={parcel.plotNum} onChange={(e) => handleParcelChange(parcel.id, 'plotNum', e.target.value)} />
                                            </div>
                                        </div>

                                        {/* === GEOMETRY OPTION: Only for parcels after the first === */}
                                        {index > 0 && (
                                            <div className="form-group" style={{ marginTop: '20px', padding: '14px', backgroundColor: 'rgba(100, 255, 218, 0.07)', borderRadius: '12px', border: '1px solid rgba(100, 255, 218, 0.25)' }}>
                                                <label style={{ color: '#64ffda', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                    📍 Location / Geometry
                                                </label>
                                                <p style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', marginBottom: '10px', fontStyle: 'italic' }}>
                                                    Is the location of this parcel same as Parcel 1?
                                                </p>
                                                <select
                                                    className="beast-input"
                                                    value={parcel.sameGeometry}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        if (val === 'same') {
                                                            // Auto-copy coordinates from the first parcel
                                                            const firstParcel = landParcels[0];
                                                            handleParcelChange(parcel.id, 'sameGeometry', 'same');
                                                            handleParcelChange(parcel.id, 'coordinates', {
                                                                latitude: [...firstParcel.coordinates.latitude],
                                                                longitude: [...firstParcel.coordinates.longitude]
                                                            });
                                                            handleParcelChange(parcel.id, 'inputMethod', firstParcel.inputMethod || 'manual');
                                                        } else if (val === 'different') {
                                                            handleParcelChange(parcel.id, 'sameGeometry', 'different');
                                                            handleParcelChange(parcel.id, 'coordinates', { latitude: [], longitude: [] });
                                                            handleParcelChange(parcel.id, 'inputMethod', 'manual');
                                                            // Scroll to location input section after a brief delay
                                                            setTimeout(() => {
                                                                const el = document.getElementById(`location-input-${parcel.id}`);
                                                                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                            }, 100);
                                                        } else {
                                                            handleParcelChange(parcel.id, 'sameGeometry', val);
                                                            handleParcelChange(parcel.id, 'coordinates', { latitude: [], longitude: [] });
                                                        }
                                                    }}
                                                    style={{ border: parcel.sameGeometry === '' ? '1px solid rgba(255,100,100,0.5)' : '1px solid rgba(100, 255, 218, 0.3)' }}
                                                >
                                                    <option value="">-- Select Location Type --</option>
                                                    <option value="same">✅ Same as Parcel 1 (Auto-copy geometry)</option>
                                                    <option value="different">✏️ Different Location (Enter manually)</option>
                                                </select>

                                                {parcel.sameGeometry === 'same' && (
                                                    <p style={{ color: '#64ffda', fontSize: '0.78rem', marginTop: '10px', padding: '8px 12px', backgroundColor: 'rgba(100,255,218,0.1)', borderRadius: '8px' }}>
                                                        ✅ Geometry copied from Parcel 1 — {landParcels[0].coordinates.latitude.length} point(s)
                                                    </p>
                                                )}
                                            </div>
                                        )}

                                        {/* === LOCATION INPUT: Show only if first parcel OR 'different' selected === */}
                                        {(index === 0 || parcel.sameGeometry === 'different') && (
                                            <React.Fragment>
                                                <div id={`location-input-${parcel.id}`} className="form-group" style={{ marginTop: '20px' }}>
                                                    <label style={{ color: '#64ffda', fontWeight: 'bold' }}>Location Input Method</label>
                                                    <select
                                                        className="beast-input"
                                                        value={parcel.inputMethod || 'manual'}
                                                        onChange={(e) => handleParcelChange(parcel.id, 'inputMethod', e.target.value)}
                                                        style={{ border: '1px solid rgba(100, 255, 218, 0.3)' }}
                                                    >
                                                        <option value="manual">✍️ Manual Lat/Lon</option>
                                                        <option value="gps">📍 Capture GPS Point</option>
                                                        <option value="kml">📂 Upload KML File</option>
                                                    </select>
                                                </div>

                                                {parcel.inputMethod === 'manual' && (
                                                    <div className="input-grid-2 animate-slide-up">
                                                        <div className="form-group">
                                                            <label>Latitude (Manual)</label>
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                className="beast-input"
                                                                placeholder="e.g. 23.4567"
                                                                value={parcel.coordinates?.latitude?.[0] !== undefined ? parcel.coordinates.latitude[0] : ''}
                                                                onChange={(e) => {
                                                                    const newLat = [...(parcel.coordinates?.latitude || [])]
                                                                    newLat[0] = e.target.value
                                                                    handleParcelChange(parcel.id, 'coordinates', { ...parcel.coordinates, latitude: newLat })
                                                                }}
                                                            />
                                                        </div>
                                                        <div className="form-group">
                                                            <label>Longitude (Manual)</label>
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                className="beast-input"
                                                                placeholder="e.g. 85.3456"
                                                                value={parcel.coordinates?.longitude?.[0] !== undefined ? parcel.coordinates.longitude[0] : ''}
                                                                onChange={(e) => {
                                                                    const newLon = [...(parcel.coordinates?.longitude || [])]
                                                                    newLon[0] = e.target.value
                                                                    handleParcelChange(parcel.id, 'coordinates', { ...parcel.coordinates, longitude: newLon })
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                {parcel.inputMethod === 'gps' && (
                                                    <button type="button" className="glass capture-gps-btn animate-slide-up" onClick={() => captureGPS(parcel.id)} disabled={capturingGps === parcel.id}>
                                                        {capturingGps === parcel.id ? '🛰️ Capturing...' : `📍 Capture GPS Point (${parcel.coordinates.latitude.length} pts)`}
                                                    </button>
                                                )}

                                                {parcel.inputMethod === 'kml' && (
                                                    <div className="animate-slide-up" style={{ marginTop: '10px', padding: '12px', backgroundColor: 'rgba(100, 255, 218, 0.03)', borderRadius: '10px', border: '1px dashed rgba(100, 255, 218, 0.3)' }}>
                                                        <p style={{ color: '#64ffda', fontSize: '0.8rem', fontWeight: '600', marginBottom: '8px' }}>📂 Upload KML File</p>
                                                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.7rem', marginBottom: '10px', fontStyle: 'italic' }}>
                                                            Upload a .kml file — coordinates will be auto-extracted and shown on the map.
                                                        </p>
                                                        <input
                                                            type="file"
                                                            accept=".kml,application/vnd.google-earth.kml+xml"
                                                            className="beast-input"
                                                            onChange={(e) => {
                                                                const file = e.target.files[0]
                                                                if (file) {
                                                                    if (file.size > 5 * 1024 * 1024) {
                                                                        alert(`⚠️ KML file too large! Maximum allowed size is 5MB. Your file: ${(file.size / (1024 * 1024)).toFixed(2)}MB`);
                                                                        e.target.value = '';
                                                                        return;
                                                                    }
                                                                    parseKMLFile(file, parcel.id)
                                                                }
                                                            }}
                                                        />
                                                        {parcel.kmlPreview && (
                                                            <p style={{ color: '#64ffda', fontSize: '0.75rem', marginTop: '8px' }}>
                                                                ✅ KML: {typeof parcel.kmlPreview === 'string' ? parcel.kmlPreview : 'Uploaded'} — {parcel.coordinates.latitude.length} pts
                                                            </p>
                                                        )}
                                                    </div>
                                                )}

                                            </React.Fragment>
                                        )}

                                        <div className="document-upload-section" style={{ marginTop: '20px', padding: '15px', backgroundColor: 'rgba(100, 255, 218, 0.05)', borderRadius: '12px', border: '1px solid rgba(100, 255, 218, 0.1)' }}>
                                            <h6 style={{ color: '#64ffda', marginBottom: '15px', fontSize: '1rem' }}>Parcel Documents</h6>
                                            <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '15px', fontStyle: 'italic' }}>
                                                Accepted Formats: JPEG, JPG, PNG, PDF only
                                            </p>

                                            <div className="form-group">
                                                <label>Farmer Photo <span style={{ color: '#ff4d4f' }}>* (Required)</span></label>
                                                <input type="file" accept="image/*,.pdf" onChange={(e) => handleParcelFileChange(parcel.id, 'farmerPhoto', e)} className="beast-input" />
                                                {parcel.farmerPhotoPreview && (
                                                    <div className="file-preview-container" onClick={() => { setPreviewUrl(convertGCSUrl(parcel.farmerPhotoPreview)); setPreviewTitle('Farmer Photo'); setIsPreviewOpen(true); }} style={{ marginTop: '10px' }}>
                                                        <div className="secure-image-container">
                                                            {parcel.farmerPhoto?.type?.includes('pdf') || (typeof parcel.farmerPhotoPreview === 'string' && parcel.farmerPhotoPreview.includes('flaticon.com')) ? (<div className="pdf-preview-box"><span style={{ fontSize: '2rem' }}>📄</span><span>View Photo PDF</span></div>) : (<img src={convertGCSUrl(parcel.farmerPhotoPreview)} alt="Preview" className="file-preview-img" onDragStart={(e) => e.preventDefault()} />)}
                                                        </div>
                                                        <div className="preview-overlay">👁️ View Securely</div>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="form-group">
                                                <label>Aadhar Card <span style={{ color: '#ff4d4f' }}>* (Required)</span></label>
                                                <input type="file" accept="image/*,.pdf" onChange={(e) => handleParcelFileChange(parcel.id, 'aadharCard', e)} className="beast-input" />
                                                {parcel.aadharCardPreview && (
                                                    <div className="file-preview-container" onClick={() => { setPreviewUrl(convertGCSUrl(parcel.aadharCardPreview)); setPreviewTitle('Aadhar Card'); setIsPreviewOpen(true); }} style={{ marginTop: '10px' }}>
                                                        <div className="secure-image-container">
                                                            {parcel.aadharCard?.type?.includes('pdf') || (typeof parcel.aadharCardPreview === 'string' && parcel.aadharCardPreview.includes('flaticon.com')) ? (<div className="pdf-preview-box"><span style={{ fontSize: '2rem' }}>📄</span><span>View Aadhar PDF</span></div>) : (<img src={convertGCSUrl(parcel.aadharCardPreview)} alt="Preview" className="file-preview-img" onDragStart={(e) => e.preventDefault()} />)}
                                                        </div>
                                                        <div className="preview-overlay">👁️ View Securely</div>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="form-group" style={{ marginBottom: '0' }}>
                                                <label>Signed Agreement <span style={{ color: '#ff4d4f' }}>* (Required)</span></label>
                                                <input type="file" accept="image/*,.pdf" onChange={(e) => handleParcelFileChange(parcel.id, 'agreement', e)} className="beast-input" />
                                                {parcel.agreementPreview && (
                                                    <div className="file-preview-container" onClick={() => { setPreviewUrl(convertGCSUrl(parcel.agreementPreview)); setPreviewTitle('Signed Agreement'); setIsPreviewOpen(true); }} style={{ marginTop: '10px' }}>
                                                        <div className="secure-image-container">
                                                            {parcel.agreement?.type?.includes('pdf') || (typeof parcel.agreementPreview === 'string' && parcel.agreementPreview.includes('flaticon.com')) ? (<div className="pdf-preview-box"><span style={{ fontSize: '2rem' }}>📄</span><span>View Agreement PDF</span></div>) : (<img src={convertGCSUrl(parcel.agreementPreview)} alt="Preview" className="file-preview-img" onDragStart={(e) => e.preventDefault()} />)}
                                                        </div>
                                                        <div className="preview-overlay">👁️ View Securely</div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Land Ownership Document */}
                                            <div className="form-group" style={{ marginTop: '15px', marginBottom: '0' }}>
                                                <label style={{ color: '#64ffda' }}>📜 Land Ownership Document <span style={{ color: '#ff4d4f' }}>* (Required)</span></label>
                                                <input type="file" accept="image/*,.pdf" onChange={(e) => handleParcelFileChange(parcel.id, 'landCoverDocument', e)} className="beast-input" />
                                                {parcel.landCoverDocumentPreview && (
                                                    <div className="file-preview-container" onClick={() => { setPreviewUrl(convertGCSUrl(parcel.landCoverDocumentPreview)); setPreviewTitle('Land Ownership Document'); setIsPreviewOpen(true); }} style={{ marginTop: '10px' }}>
                                                        <div className="secure-image-container">
                                                            {parcel.landCoverDocument?.type?.includes('pdf') || (typeof parcel.landCoverDocumentPreview === 'string' && parcel.landCoverDocumentPreview.includes('flaticon.com')) ? (<div className="pdf-preview-box"><span style={{ fontSize: '2rem' }}>📄</span><span>View Ownership Doc PDF</span></div>) : (<img src={convertGCSUrl(parcel.landCoverDocumentPreview)} alt="Preview" className="file-preview-img" onDragStart={(e) => e.preventDefault()} />)}
                                                        </div>
                                                        <div className="preview-overlay">👁️ View Securely</div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )
                        ))}

                        {/* LIVE GPS MAP PREVIEW - Only Active Parcel */}
                        <div className="map-preview-container">
                            <div className="map-header">
                                <span className="map-title">📍 Live GPS Preview — Parcel {activeParcelIndex + 1}</span>
                                <span className="map-hint">Showing current parcel only</span>
                            </div>
                            <div style={{ height: '300px', width: '100%', borderRadius: '12px', overflow: 'hidden', border: '1px solid rgba(100, 255, 218, 0.3)' }}>
                                <MapContainer
                                    center={[20.5937, 78.9629]}
                                    zoom={4}
                                    style={{ height: '100%', width: '100%' }}
                                    scrollWheelZoom={false}
                                >
                                    <TileLayer
                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    />
                                    {(() => {
                                        const activeParcel = landParcels[activeParcelIndex];
                                        if (!activeParcel) return null;
                                        const positions = activeParcel.coordinates.latitude.map((lat, i) => [
                                            parseFloat(lat),
                                            parseFloat(activeParcel.coordinates.longitude[i])
                                        ]).filter(pos => !isNaN(pos[0]) && !isNaN(pos[1]));

                                        if (positions.length === 0) return null;

                                        return (
                                            <React.Fragment>
                                                {positions.length >= 3 && (
                                                    <Polygon
                                                        positions={positions}
                                                        pathOptions={{
                                                            color: '#64ffda',
                                                            fillColor: '#64ffda',
                                                            fillOpacity: 0.3
                                                        }}
                                                    />
                                                )}
                                                {positions.length > 0 && positions.length < 3 && (
                                                    positions.map((pos, i) => (
                                                        <Marker key={i} position={pos} />
                                                    ))
                                                )}
                                                <ChangeView center={positions[positions.length - 1]} zoom={18} />
                                            </React.Fragment>
                                        );
                                    })()}
                                </MapContainer>
                            </div>
                        </div>

                        <div className="action-buttons">
                            <button type="button" className="glass btn-back" onClick={handleBackParcelStep}>Back</button>
                            <button type="button" className="beast-btn btn-submit" onClick={handleNextParcelStep}>
                                {activeParcelIndex < landParcels.length - 1 ? 'Next Parcel 👉' : 'Next Step 👉'}
                            </button>
                        </div>
                    </div>
                )}



                {/* STEP 3: PREVIEW & SUBMIT */}
                {step === 3 && (
                    <div className="fade-in">
                        <h4 className="header-title-m3 preview-section-title">4. Review Application</h4>

                        {/* Farmer Details Section */}
                        <div className="preview-section">
                            <div className="preview-header">
                                <h5 className="preview-title">👤 Farmer & Location</h5>
                                <button type="button" className="edit-btn-text" onClick={() => setStep(1)}>Edit</button>
                            </div>
                            {/* Horizontal Layout Container */}
                            <div className="preview-horizontal-container">
                                <div className="preview-item">
                                    <span className="preview-label">Full Name</span>
                                    <span className="preview-value">{formData.farmerName}</span>
                                </div>

                                <div className="preview-item">
                                    <span className="preview-label">Village / GP</span>
                                    <span className="preview-value">{formData.village}, {formData.grampanchayat}</span>
                                </div>
                                <div className="preview-item" style={{ flex: '2 1 300px' }}> {/* Give more space to address */}
                                    <span className="preview-label">Block / District / State</span>
                                    <span className="preview-value">{formData.block}, {formData.district}, {formData.state}</span>
                                </div>
                                <div className="preview-item">
                                    <span className="preview-label">Area Type</span>
                                    <span className="preview-value">{formData.interventionAreaType}</span>
                                </div>
                            </div>

                            {(formData.nearestWaterSource || formData.sourceOfIrrigation) && (
                                <div className="preview-horizontal-container" style={{ marginTop: '10px', borderTop: '1px var(--glass-border) solid', paddingTop: '10px' }}>
                                    {formData.nearestWaterSource && (
                                        <div className="preview-item">
                                            <span className="preview-label">Water Source</span>
                                            <span className="preview-value">{formData.nearestWaterSource}</span>
                                        </div>
                                    )}
                                    {formData.sourceOfIrrigation && (
                                        <div className="preview-item">
                                            <span className="preview-label">Irrigation Method</span>
                                            <span className="preview-value">{formData.sourceOfIrrigation}</span>
                                        </div>
                                    )}
                                    {formData.waterSourceGeocoordinates && (
                                        <div className="preview-item">
                                            <span className="preview-label">Water Source Coords</span>
                                            <span className="preview-value">{formData.waterSourceGeocoordinates}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {(formData.plotSize || formData.plantationYear || formData.species || formData.density) && (
                                <div className="preview-horizontal-container" style={{ marginTop: '10px', borderTop: '1px var(--glass-border) solid', paddingTop: '10px' }}>
                                    <div className="preview-item">
                                        <span className="preview-label">Plot Size</span>
                                        <span className="preview-value">{formData.plotSize} HA</span>
                                    </div>
                                    <div className="preview-item">
                                        <span className="preview-label">Plantation Year</span>
                                        <span className="preview-value">{formData.plantationYear}</span>
                                    </div>
                                    <div className="preview-item">
                                        <span className="preview-label">Species</span>
                                        <span className="preview-value">{formData.species}</span>
                                    </div>
                                    <div className="preview-item">
                                        <span className="preview-label">Density</span>
                                        <span className="preview-value">{formData.density}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Parcels Section */}
                        <div className="preview-section">
                            <div className="preview-header">
                                <h5 className="preview-title">🌾 Land Parcels ({landParcels.length})</h5>
                                <button type="button" className="edit-btn-text" onClick={() => setStep(2)}>Edit</button>
                            </div>
                            {landParcels.map((p, i) => (
                                <div key={p.id} className="parcel-card">
                                    <div className="parcel-header">
                                        <h6 className="parcel-title">Parcel #{i + 1}: {p.parcelName || 'Unnamed'}</h6>
                                    </div>
                                    <div className="preview-horizontal-container">
                                        <div className="preview-item">
                                            <span className="preview-label">Area (HA)</span>
                                            <span className="preview-value">{p.areaInHectares} HA</span>
                                        </div>
                                        <div className="preview-item">
                                            <span className="preview-label">Plot No</span>
                                            <span className="preview-value">{p.plotNum || 'N/A'}</span>
                                        </div>
                                        <div className="preview-item">
                                            <span className="preview-label">Mobile</span>
                                            <span className="preview-value">{p.contact || 'N/A'}</span>
                                        </div>
                                        <div className="preview-item">
                                            <span className="preview-label">Gender</span>
                                            <span className="preview-value">{p.gender || 'N/A'}</span>
                                        </div>
                                        <div className="preview-item">
                                            <span className="preview-label">Crop</span>
                                            <span className="preview-value">{p.cropType || 'N/A'}</span>
                                        </div>
                                        <div className="preview-item">
                                            <span className="preview-label">GPS Points</span>
                                            <span className="preview-value">{p.coordinates.latitude.length} Captured</span>
                                        </div>
                                    </div>
                                    <div className="document-grid" style={{ marginTop: '10px' }}>
                                        <div className="doc-preview">
                                            <span className="doc-icon">👤</span>
                                            <span className="doc-label">{p.farmerPhoto || p.farmerPhotoPreview ? 'Photo ✅' : 'No Photo'}</span>
                                        </div>
                                        <div className="doc-preview">
                                            <span className="doc-icon">🆔</span>
                                            <span className="doc-label">{p.aadharCard || p.aadharCardPreview ? 'Aadhar ✅' : 'No Aadhar'}</span>
                                        </div>
                                        <div className="doc-preview">
                                            <span className="doc-icon">📝</span>
                                            <span className="doc-label">{p.agreement || p.agreementPreview ? 'Agreement ✅' : 'No Agreement'}</span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="action-buttons">
                            <button type="button" className="glass btn-back" onClick={() => setStep(2)}>Back</button>
                            <button type="submit" className="beast-btn btn-submit" disabled={loading}>
                                {loading ? 'SUBMITTING...' : '✅ CONFIRM & SUBMIT'}
                            </button>
                        </div>
                    </div>
                )}

            </form>

            {/* SECURE FULL-SCREEN MODAL */}
            {isPreviewOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100vw',
                    height: '100vh',
                    backgroundColor: 'rgba(0,0,0,0.95)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    zIndex: 10000,
                    padding: '20px'
                }}>
                    <header style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                        <h4 style={{ color: 'white', margin: 0 }}>{previewTitle}</h4>
                        <button
                            onClick={() => setIsPreviewOpen(false)}
                            style={{ background: 'var(--primary)', border: 'none', color: 'black', padding: '8px 16px', borderRadius: '8px', fontWeight: 'bold' }}
                        >CLOSE</button>
                    </header>

                    <div className="secure-image-container" onContextMenu={(e) => e.preventDefault()}>
                        <img
                            src={previewUrl}
                            alt="Full Document"
                            style={{ maxWidth: '100%', maxHeight: '80vh', borderRadius: '12px' }}
                            onDragStart={(e) => e.preventDefault()}
                        />
                    </div>

                    <p style={{ marginTop: '20px', color: 'var(--text-secondary)', fontSize: '0.8rem', fontStyle: 'italic', textAlign: 'center' }}>
                        🛡️ Document protection active. Sharing/Downloading is restricted.
                    </p>
                </div>
            )}
        </div>
    )
}

export default LandParcelForm
