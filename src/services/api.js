import axios from 'axios'
import { cacheData, getCachedData } from '../utils/indexedDB'

const API_MONITORING_URL = 'https://module1-survey-backend-git-13977221722.asia-south2.run.app'
const API_KEY = 'AIzaSyDYMH6FgbM5lphawDk1vc_DNipWXX_ITOU'

// Module 1 Instance (Port 8080)
const apiInstance = axios.create({
    baseURL: 'https://module1-survey-backend-git-13977221722.asia-south2.run.app/api',
    headers: {
        'x-api-key': API_KEY
    }
})

// Module 2 Instance (Port 8081)
const apiMonitoringInstance = axios.create({
    baseURL: `${API_MONITORING_URL}/api`,
    headers: {
        'x-api-key': API_KEY
    }
})

// Interceptors for Auth
const authInterceptor = (config) => {
    const token = localStorage.getItem('token')
    if (token) {
        config.headers['Authorization'] = `Bearer ${token}`
    }
    return config
}

apiInstance.interceptors.request.use(authInterceptor, (error) => Promise.reject(error))
apiMonitoringInstance.interceptors.request.use(authInterceptor, (error) => Promise.reject(error))

// MODULE 3 API Configuration
// MODULE 3 API Configuration
// Production Backend URL (Cloud Run)
// Local Backend URL (for development)
const MODULE3_BASE_URL = 'https://module3-survey-backend-git-13977221722.asia-south2.run.app/api'
// Production Backend URL (Cloud Run)
// const MODULE3_BASE_URL = 'https://module3-survey-backend-13977221722.asia-south1.run.app/api'

const apiModule3Instance = axios.create({
    baseURL: MODULE3_BASE_URL,
    headers: {
        'x-api-key': 'AIzaSyDYMH6FgbM5lphawDk1vc_DNipWXX_ITOU'
    }
})

// Inject Token for Module 3 too
apiModule3Instance.interceptors.request.use((config) => {
    console.log('[API] Module 3 Request:', config.method?.toUpperCase(), config.url)
    console.log('[API] Headers before modification:', config.headers)

    const token = localStorage.getItem('token')
    if (token) {
        config.headers['Authorization'] = `Bearer ${token}`
    }

    // Ensure x-api-key is always present
    if (!config.headers['x-api-key']) {
        config.headers['x-api-key'] = 'AIzaSyDYMH6FgbM5lphawDk1vc_DNipWXX_ITOU'
        console.log('[API] Added missing x-api-key header')
    }

    console.log('[API] Final headers:', config.headers)
    return config
}, (error) => Promise.reject(error))

const api = {
    // ... Existing Module 1 Methods ...
    getProjects: async (userEmail) => {
        const res = await apiInstance.get('/projects')
        if (res.data.success && userEmail) {
            await cacheData(`projects_${userEmail}`, res.data.projects)
        }
        return res
    },
    getFacilitators: async (projectCode) => {
        const res = await apiInstance.get(`/facilitators/${projectCode}`)
        if (res.data.success) {
            await cacheData(`facilitators_${projectCode}`, res.data.facilitators)
        }
        return res
    },

    submitMeeting: (formData, config = {}) => {
        return apiInstance.post('/submit-meeting', formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },
    getMyMeetings: async (identifier) => {
        try {
            const res = await apiInstance.get(`/meetings?submittedBy=${identifier}`)
            if (res.data.success) {
                await cacheData(`history_${identifier}`, res.data.meetings)
                // PROACTIVE CACHING: Cache each meeting individually
                if (res.data.meetings && res.data.meetings.length > 0) {
                    for (const m of res.data.meetings) {
                        await cacheData(`meeting_details_${m.id}`, m)
                    }
                }
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`history_${identifier}`)
            if (cached) return { data: { success: true, meetings: cached, offline: true } }
            throw error
        }
    },

    updateMeeting: (id, formData, config = {}) => {
        return apiInstance.put(`/update-meeting/${id}`, formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },

    getMeetings: () => apiInstance.get('/meetings'),
    getMeetingDetails: async (id) => {
        try {
            const res = await apiInstance.get(`/meetings/${id}`)
            if (res.data.success) {
                await cacheData(`meeting_details_${id}`, res.data.meeting)
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`meeting_details_${id}`)
            if (cached) return { data: { success: true, meeting: cached, offline: true } }
            throw error
        }
    },
    deleteMeeting: (id) => apiInstance.delete(`/meetings/${id}`),

    // --- MODULE 3 APIs ---
    submitLandParcel: (formData, config = {}) => {
        return apiModule3Instance.post('/submit', formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },
    updateLandParcel: (id, formData, config = {}) => {
        return apiModule3Instance.put(`/farmers/${id}`, formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },
    getModule3Projects: () => apiModule3Instance.get('/projects'),
    // Get Module 3 Farmers (Filtered by submittedBy if provided)
    getModule3Farmers: async (submittedBy = '') => {
        try {
            const res = await apiModule3Instance.get(`/farmers${submittedBy ? `?submittedBy=${submittedBy}` : ''}`)
            if (res.data.success) {
                await cacheData(`history_m3_${submittedBy}`, res.data.farmers)
                // PROACTIVE CACHING: Cache each farmer individually for offline edit support
                if (res.data.farmers && res.data.farmers.length > 0) {
                    for (const f of res.data.farmers) {
                        await cacheData(`farmer_m3_${f.id}`, f)
                    }
                }
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`history_m3_${submittedBy}`)
            if (cached) return { data: { success: true, farmers: cached, offline: true } }
            throw error
        }
    },
    // Get single farmer by ID
    getFarmerById: async (id) => {
        try {
            const res = await apiModule3Instance.get(`/farmers/${id}`)
            if (res.data.success) {
                await cacheData(`farmer_m3_${id}`, res.data.farmer)
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`farmer_m3_${id}`)
            if (cached) return { data: { success: true, farmer: cached, offline: true } }
            throw error
        }
    },
    // --- MONITORING (MODULE 2) APIs ---
    getMonitoringProjects: async (userEmail) => {
        const res = await apiMonitoringInstance.get('/projects')
        if (res.data.success && userEmail) {
            await cacheData(`projects_m2_${userEmail}`, res.data.projects)
        }
        return res
    },
    submitMonitoringSurvey: (formData, config = {}) => {
        return apiMonitoringInstance.post('/submit-survey', formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },
    getMonitoringSurveys: async (submittedBy = '') => {
        try {
            const res = await apiMonitoringInstance.get(`/surveys${submittedBy ? `?submittedBy=${submittedBy}` : ''}`)
            if (res.data.success) {
                await cacheData(`history_m2_${submittedBy}`, res.data.surveys)
                if (res.data.surveys && res.data.surveys.length > 0) {
                    for (const s of res.data.surveys) {
                        await cacheData(`survey_m2_${s.id}`, s)
                    }
                }
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`history_m2_${submittedBy}`)
            if (cached) return { data: { success: true, surveys: cached, offline: true } }
            throw error
        }
    },
    getMonitoringSurveyById: async (id) => {
        try {
            const res = await apiMonitoringInstance.get(`/surveys/${id}`)
            if (res.data.success) {
                await cacheData(`survey_m2_${id}`, res.data.survey)
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`survey_m2_${id}`)
            if (cached) return { data: { success: true, survey: cached, offline: true } }
            throw error
        }
    },
    // ---------------------

    // Location APIs - Database Driven (Project-aware)
    getStates: (projectCode) => apiInstance.get('/locations/states', { params: { projectCode } }),
    getDistricts: (stateId, projectCode) => apiInstance.get(`/locations/districts/${stateId}`, { params: { projectCode } }),
    getBlocks: (districtId, projectCode) => apiInstance.get(`/locations/blocks/${districtId}`, { params: { projectCode } }),
    getPanchayats: (blockId, projectCode) => apiInstance.get(`/locations/panchayats/${blockId}`, { params: { projectCode } }),
    getVillages: (blockId, projectCode, gramPanchayat) =>
        apiInstance.get(`/locations/villages/${blockId}`, { params: { projectCode, gramPanchayat } }),

    login: (email, password) => apiInstance.post('/auth/login', { email, password }),

    // --- TRAINING MODULE APIs ---
    getTrainingProjects: async (userEmail) => {
        const res = await apiInstance.get('/projects')
        if (res.data.success && userEmail) {
            await cacheData(`projects_training_${userEmail}`, res.data.projects)
        }
        return res
    },
    submitTraining: (formData, config = {}) => {
        return apiInstance.post('/submit-training', formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },
    updateTraining: (id, formData, config = {}) => {
        return apiInstance.put(`/training/${id}`, formData, {
            ...config,
            headers: {
                ...config.headers,
                'Content-Type': 'multipart/form-data'
            }
        })
    },
    getTrainingRecords: async (submittedBy = '') => {
        try {
            const res = await apiInstance.get(`/training${submittedBy ? `?submittedBy=${submittedBy}` : ''}`)
            if (res.data.success) {
                await cacheData(`history_training_${submittedBy}`, res.data.trainings)
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`history_training_${submittedBy}`)
            if (cached) return { data: { success: true, trainings: cached, offline: true } }
            throw error
        }
    },
    getTrainingById: async (id) => {
        try {
            const res = await apiInstance.get(`/training/${id}`)
            if (res.data.success) {
                await cacheData(`training_${id}`, res.data.training)
            }
            return res
        } catch (error) {
            const cached = await getCachedData(`training_${id}`)
            if (cached) return { data: { success: true, training: cached, offline: true } }
            throw error
        }
    }
}

export default api
