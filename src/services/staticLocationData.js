import { comprehensiveLocationData } from '../assets/comprehensiveLocationData'

// Static location data service - No API calls needed!
// All India location data pre-loaded for instant offline access

// NO LOADING NEEDED - DATA IS IMPORTED DIRECTLY
export const loadLocationData = async () => {
    return comprehensiveLocationData
}

// Get all states
export const getStates = async () => {
    const states = Object.keys(comprehensiveLocationData).map(stateName => ({
        id: stateName, // Using name as ID for simplicity in manual mode
        name: stateName
    }))
    return { data: { data: states, success: true } }
}

// Get districts by state identifier (state name in this case)
export const getDistricts = async (stateId) => {
    const state = comprehensiveLocationData[stateId]
    if (!state) return { data: { data: [], success: true } }

    const districts = Object.keys(state.districts).map(distName => ({
        id: distName,
        name: distName
    }))
    return { data: { data: districts, success: true } }
}

// Get blocks by district identifier
export const getBlocks = async (districtId) => {
    // districtId is the name here
    for (const stateName in comprehensiveLocationData) {
        const district = comprehensiveLocationData[stateName].districts[districtId]
        if (district) {
            const blocks = Object.keys(district.blocks).map(blockName => ({
                id: blockName,
                name: blockName
            }))
            return { data: { data: blocks, success: true } }
        }
    }
    return { data: { data: [], success: true } }
}

// Get Panchayats by block identifier
export const getPanchayats = async (blockId) => {
    for (const stateName in comprehensiveLocationData) {
        for (const distName in comprehensiveLocationData[stateName].districts) {
            const block = comprehensiveLocationData[stateName].districts[distName].blocks[blockId]
            if (block) {
                const panchayats = block.panchayats.map(p => ({
                    id: p,
                    name: p
                }))
                return { data: { data: panchayats, success: true } }
            }
        }
    }
    return { data: { data: [], success: true } }
}

// Get Villages by block identifier
export const getVillages = async (blockId) => {
    for (const stateName in comprehensiveLocationData) {
        for (const distName in comprehensiveLocationData[stateName].districts) {
            const block = comprehensiveLocationData[stateName].districts[distName].blocks[blockId]
            if (block) {
                const villages = block.villages.map(v => ({
                    id: v,
                    name: v
                }))
                return { data: { data: villages, success: true } }
            }
        }
    }
    return { data: { data: [], success: true } }
}

export default {
    loadLocationData,
    getStates,
    getDistricts,
    getBlocks,
    getPanchayats,
    getVillages
}

