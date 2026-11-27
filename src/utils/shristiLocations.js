import { PRASARI_LOCATIONS } from './prasariLocations'

/**
 * STATIC LOCATION DATA for Shristi Project (FCF048)
 * Embedded directly in the frontend bundle — works 100% offline.
 * Source: Srishti_Dhenkanal_Block.xlsx → FINAL sheet
 */

const SHRISTI_LOCATIONS = [
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Asanpart", village: "Asanpart" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Asanpart", village: "Gidhibas" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Baria", village: "Baria" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Baria", village: "Ratanpur" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Khuntapada", village: "Parvatipur" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Badadumuria", village: "Ramchandrapur" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Badadumuria", village: "Chakulia" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Arsala", village: "Durgapur" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Khuntapada", village: "Asuki" },
    { state: "Odisha", district: "Keonjhar", block: "Jhumpura", gp: "Khuntapada", village: "Mahadevpur" },
    { state: "Odisha", district: "Keonjhar", block: "Champua", gp: "Rajia", village: "Patala" },
    { state: "Odisha", district: "Keonjhar", block: "Champua", gp: "Rajia", village: "Rajia" },
    { state: "Odisha", district: "Keonjhar", block: "Champua", gp: "Sarei", village: "Tuntuna" },
    { state: "Odisha", district: "Keonjhar", block: "Harichandanpur", gp: "Bareigoda", village: "Bareigoda" },
    { state: "Odisha", district: "Keonjhar", block: "Harichandanpur", gp: "Gaunighasa", village: "Chilikidara" },
    { state: "Odisha", district: "Keonjhar", block: "Harichandanpur", gp: "Thakurpada", village: "Ghasanatangar" },
    { state: "Odisha", district: "Keonjhar", block: "Harichandanpur", gp: "Thakurpada", village: "Deulahudi" },
    { state: "Odisha", district: "Keonjhar", block: "Harichandanpur", gp: "Dhurudiamba", village: "Karadapal" },
    { state: "Odisha", district: "Keonjhar", block: "Harichandanpur", gp: "R.Palasapal", village: "Budhipada" },
    { state: "Odisha", district: "Keonjhar", block: "Patna", gp: "", village: "" },
    { state: "Odisha", district: "Keonjhar", block: "Banspal", gp: "", village: "" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Badapathara", village: "Bahalda" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Badapathara", village: "Rangamatia" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Badapathara", village: "Chapaldihi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Dengam", village: "Srirampur" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Bangra", village: "Salabani" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Bholagadia", village: "Dabak" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Bholagadia", village: "Nuagaon" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Dengam", village: "Mahuldihi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Dengam", village: "Dengam" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Dengam", village: "Andiatikira" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Dengam", village: "Biprachandrapur" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Bangra", village: "Satpoutia" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Bholagadia", village: "Sanaolia" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Badapathara", village: "Kusumghati" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Bangra", village: "Raiagidi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Badapathara", village: "Girischandrapur" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: "Karkachia", village: "Raidihi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Khunta", gp: null, village: "Adipur" },
    { state: "Odisha", district: "Dhenkanal", block: "Dhenkanal Sadar", gp: "Baladiabandha", village: "Mahulapada patch--1-1" },
    { state: "Odisha", district: "Dhenkanal", block: "Dhenkanal Sadar", gp: "Baladiabandha", village: "Mahulapada patch 2-2" },
    { state: "Odisha", district: "Dhenkanal", block: "Dhenkanal Sadar", gp: "Baladiabandha", village: "Mahulapada patch 2" },
    { state: "Odisha", district: "Dhenkanal", block: "Dhenkanal Sadar", gp: "Baladiabandha", village: "Baladiabandha" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Mandar", village: "Nabalinga" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Mandar", village: "Dolar" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Poruhakhoja", village: "Baniapada" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Chudakhiakateni" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Chudakhiakateni -3" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Koluha" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Chudakhiakateni -2_3" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Chudakhiakateni -2_1" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Chudakhiakateni -2_2" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Singa" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Raitala", village: "Bajuria" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Karamul", village: "Bhaliakana" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Karamul", village: "Aswakhola" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Karamul", village: "Majhipal" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Kaluria", village: "Mahapada" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Kaluria", village: "Latadeipur" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Kaluria", village: "Kaluria" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Bainsia", village: "Ambabahali" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Bainsia", village: "Gopalpur" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Neulapoi", village: "Neulapoi -1" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Neulapoi", village: "Neulapoi -2" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Kabera", village: "Berena" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Kabera", village: "Chirulei" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Barada", village: "Kusida" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Deogaon", village: "Totapada" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Deogaon", village: "Mahulkhali" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Deogaon", village: "Jokanandi" },
    { state: "Odisha", district: "Dhenkanal", block: "Gondia", gp: "Deogaon", village: "Nalagaji" },
    { state: "Odisha", district: "Dhenkanal", block: "Hindol", gp: "Nabakishorpur", village: "Kapisahi" },
    { state: "Odisha", district: "Dhenkanal", block: "Hindol", gp: "Nabakishorpur", village: "Kalipoi" },
    { state: "Odisha", district: "Dhenkanal", block: "Hindol", gp: "Nabakishorpur", village: "Alusing" },
    { state: "Odisha", district: "Dhenkanal", block: "Hindol", gp: "Bampa", village: "Bampa" },
    { state: "Odisha", district: "Dhenkanal", block: "Hindol", gp: "Bampa", village: "Jagannathpur" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Baruan", village: "Udayagiri" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Baruan", village: "Ichhabatipur" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Rn pur", village: "Machhia" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Sogar", village: "Sogar" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Sogar", village: "Rabada" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Kusumajodi", village: "Kusumajodi" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Anlabereni", village: "Khatuahata" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Kotagara", village: "Salia" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Kotagara", village: "Dadhikhai pach 1" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Kotagara", village: "Dadhikhai pach 2" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Bankual", village: "Danapasi" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Baruan K", village: "Jamujhara" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Baruan K", village: "Kotrapali" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Bhairpur", village: "Bhairpur" },
    { state: "Odisha", district: "Dhenkanal", block: "Kamakhyanagar", gp: "Baligorada", village: "Khatakhura" },
    { state: "Odisha", district: "Dhenkanal", block: "Kankadahada", gp: "Makuakateni", village: "Patharakata" },
    { state: "Odisha", district: "Dhenkanal", block: "Kankadahada", gp: "Bam", village: "Kirtanpur" },
    { state: "Odisha", district: "Dhenkanal", block: "Kankadahada", gp: "Kantapala", village: "Kantapala" },
    { state: "Odisha", district: "Dhenkanal", block: "Odapada", gp: "Balarampur", village: "Balarampur" },
    { state: "Odisha", district: "Dhenkanal", block: "Odapada", gp: "Kandabindha", village: "Kandabindha" },
    { state: "Odisha", district: "Dhenkanal", block: "Odapada", gp: "Gundichapada", village: "Tangiripada" },
]


// ─── SOOVA Locations (FCF051) ──────────────────────────────────────────────
export const SOOVA_LOCATIONS = [
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Nischinta", village: "Sasdapal" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Kusumbandh", village: "Hijili" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Nafri", village: "Uania" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Nischinta", village: "Nischinta" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Chandanpur", village: "Nuagan" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Chandanpur", village: "Jogibandh" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Dighi", village: "Baunsabudi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Bhuasuni", village: "Pandubadi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Badgan", village: "Kantasola" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Badgan", village: "Badagan" },
    { state: "Odisha", district: "Mayurbhanj", block: "Bangiriposi", gp: "Bhuasuni", village: "Bhuasuni" },
    { state: "Odisha", district: "Mayurbhanj", block: "Kuliana", gp: "Nodhona", village: "Kothabila" },
    { state: "Odisha", district: "Mayurbhanj", block: "Kuliana", gp: "Kuabuda", village: "Bhangabandh" },
    { state: "Odisha", district: "Mayurbhanj", block: "Kuliana", gp: "Keutinimari", village: "Phuljhara" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kalapathra", village: "Alubani" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Bhaluki", village: "Ambadali" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kalapathra", village: "Kitadihi" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kendua", village: "Rangibhol" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kendua", village: "Saratchandrapur" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Rangamatia", village: "Badasole" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kendua", village: "Kendua" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Bhaluki", village: "Asanabani" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Rangamatia", village: "Sanasole" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kendua", village: "Karamghutu" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kalapathra", village: "Jhiliribani" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kendua", village: "Kedujhari" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kendua", village: "Besarpani" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kochilaghati", village: "Godipakhari" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Balidhia", village: "Danamara" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Kalapathra", village: "Hijalagadia" },
    { state: "Odisha", district: "Mayurbhanj", block: "Samakhunta", gp: "Shyamakhunta", village: "Jyabilla" },
    { state: "Odisha", district: "Mayurbhanj", block: "Moroda", gp: "Chiktamatia", village: "Chiktamatia" },
    { state: "Odisha", district: "Mayurbhanj", block: "Moroda", gp: "Chiktamatia", village: "Bhagchatar" },
    { state: "Odisha", district: "Mayurbhanj", block: "Moroda", gp: "Chikitamata", village: "Mjana" },
    { state: "Odisha", district: "Mayurbhanj", block: "Moroda", gp: "Durgapur", village: "Bhalukchua" },
    { state: "Odisha", district: "Mayurbhanj", block: "Moroda", gp: "Barakanda", village: "Jamugadia" }
]

// ─── Helpers ───────────────────────────────────────────────────────────────

function unique(arr) {
    return [...new Set(arr)].sort()
}

function getLocationsList(projectCode) {
    if (projectCode === 'FCF051') {
        return SOOVA_LOCATIONS
    }
    if (projectCode === 'FCF047') {
        return PRASARI_LOCATIONS
    }
    return SHRISTI_LOCATIONS
}

/** Check if this is a static-data project */
export function isStaticProject(projectCode) {
    return projectCode === 'FCF048' || projectCode === 'FCF051' || projectCode === 'FCF047'
}

/** States for a static project */
export function getStaticStates(projectCode) {
    const list = getLocationsList(projectCode)
    return unique(list.map(r => r.state)).map(s => ({ id: s, name: s }))
}

/** Districts for a given state */
export function getStaticDistricts(state, projectCode) {
    const list = getLocationsList(projectCode)
    return unique(
        list.filter(r => r.state === state).map(r => r.district)
    ).map(d => ({ id: d, name: d }))
}

/** Blocks for a given district */
export function getStaticBlocks(district, projectCode) {
    const list = getLocationsList(projectCode)
    return unique(
        list.filter(r => r.district === district).map(r => r.block)
    ).map(b => ({ id: b, name: b }))
}

/** Gram Panchayats for a given block */
export function getStaticPanchayats(block, projectCode) {
    const list = getLocationsList(projectCode)
    return unique(
        list
            .filter(r => r.block === block && r.gp)
            .map(r => r.gp)
    ).map(g => ({ id: g, name: g }))
}

/** Villages for a given block (optionally filtered by GP) */
export function getStaticVillages(block, gramPanchayat, projectCode) {
    const list = getLocationsList(projectCode)
    return unique(
        list
            .filter(r => r.block === block && (!gramPanchayat || r.gp === gramPanchayat))
            .map(r => r.village)
    ).map(v => ({ id: v, name: v }))
}

// ─── Backward compatibility exports for Shristi ────────────────────────────
export function getShristiStates() {
    return getStaticStates('FCF048')
}
export function getShristiDistricts(state) {
    return getStaticDistricts(state, 'FCF048')
}
export function getShristiBlocks(district) {
    return getStaticBlocks(district, 'FCF048')
}
export function getShristiPanchayats(block) {
    return getStaticPanchayats(block, 'FCF048')
}
export function getShristiVillages(block, gramPanchayat) {
    return getStaticVillages(block, gramPanchayat, 'FCF048')
}
export function isShristiProject(projectCode) {
    return projectCode === 'FCF048'
}

export default SHRISTI_LOCATIONS

