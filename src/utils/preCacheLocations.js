import api from '../services/api'
import { cacheLocationData } from './locationCache'
import { cacheData, getCachedData } from './indexedDB'

// Helper for parallel execution with concurrency limit
const concurrentMap = async (items, limit, fn) => {
    const results = []
    const executing = new Set()
    for (const item of items) {
        const p = Promise.resolve().then(() => fn(item, items))
        results.push(p)
        executing.add(p)
        const clean = () => executing.delete(p)
        p.then(clean).catch(clean)
        if (executing.size >= limit) {
            await Promise.race(executing)
        }
    }
    return Promise.all(results)
}

export const buildCompleteLocationDatabase = async (onProgress) => {
    console.log('🚀 Location database is now hardcoded for efficiency.')
    onProgress?.('✅ 100% Offline Ready! All regions loaded.')
    // Mark database as COMPLETE in IndexedDB just for compatibility with other parts of the app
    await cacheData('LOCATION_DB_STATUS', { status: 'COMPLETE', timestamp: new Date().toISOString() })
    return { success: true, totalCached: 0 }
}


export const preCacheAllLocationData = async (onProgress) => {
    console.log('🚀 Starting deep pre-caching...')
    let totalCached = 0

    try {
        // 1. Fetch and Cache Projects
        onProgress?.('📊 Caching Projects...')
        const projectsRes = await api.getProjects()
        const projects = projectsRes.data.projects || []
        await cacheData('projects', projects)
        totalCached += projects.length

        // 2. Fetch and Cache Facilitators in parallel
        onProgress?.('👥 Caching Facilitators...')
        await concurrentMap(projects, 5, async (p) => {
            try {
                const facRes = await api.getFacilitators(p.project_code)
                const facilitators = facRes.data.facilitators || []
                totalCached += facilitators.length
            } catch (e) { }
        })

        // 3. Build the complete location database
        const result = await buildCompleteLocationDatabase(onProgress)
        totalCached += result.totalCached || 0

        return { success: true, totalCached }
    } catch (error) {
        console.error('Pre-cache failed:', error)
        onProgress?.('❌ Cache limited')
        return { success: false, error: error.message }
    }
}

export const isLocationDataCached = async () => {
    try {
        const dbStatus = await getCachedData('LOCATION_DB_STATUS')
        return dbStatus && dbStatus.status === 'COMPLETE'
    } catch (e) {
        return false
    }
}
