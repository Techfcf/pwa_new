import { cacheData, getCachedData } from './indexedDB'
import {
    isShristiProject,
    getShristiStates,
    getShristiDistricts,
    getShristiBlocks,
    getShristiPanchayats,
    getShristiVillages,
} from './shristiLocations'

// Cache keys for different location levels
const CACHE_KEYS = {
    STATES: 'location_states',
    DISTRICTS: 'location_districts_',
    BLOCKS: 'location_blocks_',
    PANCHAYATS: 'location_panchayats_',
    VILLAGES: 'location_villages_'
}

// Cache location data with parent code
export const cacheLocationData = async (type, parentCode, data) => {
    const key = parentCode ? `${CACHE_KEYS[type]}${parentCode}` : CACHE_KEYS[type]
    await cacheData(key, data)
}

// Get cached location data
export const getCachedLocationData = async (type, parentCode) => {
    const key = parentCode ? `${CACHE_KEYS[type]}${parentCode}` : CACHE_KEYS[type]
    return getCachedData(key)
}

// ─── Core fetch-with-cache (for non-Shristi projects) ──────────────────────
export const fetchWithCache = async (fetchFn, cacheType, parentCode = null) => {
    try {
        const response = await fetchFn()
        const data = response.data
        await cacheLocationData(cacheType, parentCode, data)
        return { data, fromCache: false }
    } catch (error) {
        console.warn(`API call failed, trying cache for ${cacheType}:`, error.message)
        const cachedData = await getCachedLocationData(cacheType, parentCode)
        if (cachedData) {
            return { data: cachedData, fromCache: true }
        }
        throw new Error(`No cached data available for ${cacheType}`)
    }
}

// ─── Shristi-aware helpers ──────────────────────────────────────────────────

/**
 * Wrap static data as the same shape that fetchWithCache returns.
 * Also stores it in IndexedDB so the existing offline queue can find it.
 */
async function fromStatic(cacheKey, staticData) {
    const formatted = { success: true, data: staticData }
    try { await cacheData(cacheKey, formatted) } catch (_) { /* ignore IndexedDB errors */ }
    return { data: formatted, fromCache: false, fromStatic: true }
}

// States
export const fetchStates = async (apiFn, projectCode) => {
    if (isShristiProject(projectCode)) {
        const data = getShristiStates()
        return fromStatic(CACHE_KEYS.STATES + '_' + projectCode, { success: true, data })
    }
    return fetchWithCache(apiFn, 'STATES')
}

// Districts
export const fetchDistricts = async (apiFn, stateCode, projectCode) => {
    if (isShristiProject(projectCode)) {
        const data = getShristiDistricts(stateCode)
        return fromStatic(`${CACHE_KEYS.DISTRICTS}${projectCode}_${stateCode}`, { success: true, data })
    }
    return fetchWithCache(() => apiFn(stateCode), 'DISTRICTS', stateCode)
}

// Blocks
export const fetchBlocks = async (apiFn, districtCode, projectCode) => {
    if (isShristiProject(projectCode)) {
        const data = getShristiBlocks(districtCode)
        return fromStatic(`${CACHE_KEYS.BLOCKS}${projectCode}_${districtCode}`, { success: true, data })
    }
    return fetchWithCache(() => apiFn(districtCode), 'BLOCKS', districtCode)
}

// Panchayats
export const fetchPanchayats = async (apiFn, blockCode, projectCode) => {
    if (isShristiProject(projectCode)) {
        const data = getShristiPanchayats(blockCode)
        return fromStatic(`${CACHE_KEYS.PANCHAYATS}${projectCode}_${blockCode}`, { success: true, data })
    }
    return fetchWithCache(() => apiFn(blockCode), 'PANCHAYATS', blockCode)
}

// Villages
export const fetchVillages = async (apiFn, blockCode, projectCode, gramPanchayat) => {
    if (isShristiProject(projectCode)) {
        const data = getShristiVillages(blockCode, gramPanchayat)
        const key = `${CACHE_KEYS.VILLAGES}${projectCode}_${blockCode}${gramPanchayat ? '_' + gramPanchayat : ''}`
        return fromStatic(key, { success: true, data })
    }
    return fetchWithCache(() => apiFn(blockCode), 'VILLAGES', blockCode)
}

export default {
    fetchStates,
    fetchDistricts,
    fetchBlocks,
    fetchPanchayats,
    fetchVillages
}
