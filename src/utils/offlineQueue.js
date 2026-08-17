import api from '../services/api'
import {
    queueSubmission,
    getPendingSubmissions,
    deletePendingSubmission,
    updateSubmissionStatus
} from './indexedDB'


// Check if online
export const isOnline = () => navigator.onLine

// Helper to convert File to Base64
const fileToBase64 = (file) => new Promise((resolve, reject) => {
    if (!file) return resolve(null)
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = () => resolve({ name: file.name, type: file.type, data: reader.result })
    reader.onerror = error => reject(error)
})

// Helper to convert Base64 object back to Blob
const base64ToFile = (base64Obj) => {
    if (!base64Obj || !base64Obj.data) return null
    const arr = base64Obj.data.split(',')
    const bstr = atob(arr[1])
    let n = bstr.length
    const u8arr = new Uint8Array(n)
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n)
    }
    return new File([u8arr], base64Obj.name || 'file.jpg', { type: base64Obj.type || 'image/jpeg' })
}

// Queue a submission for later sync
export const addToQueue = async (formData) => {
    try {
        // Convert any files to base64 for safe IndexedDB storage
        const processedData = { ...formData, files: {} }
        
        if (formData.files) {
            for (const key of Object.keys(formData.files)) {
                const fileValue = formData.files[key];
                if (!fileValue) continue;

                if (key === 'parcelDocuments' && Array.isArray(fileValue)) {
                    // Handle array of parcel documents (Module 3)
                    processedData.files[key] = await Promise.all(fileValue.map(async (p) => ({
                        ...p,
                        farmerPhoto: await fileToBase64(p.farmerPhoto),
                        aadharCard: await fileToBase64(p.aadharCard),
                        agreement: await fileToBase64(p.agreement),
                        landCoverDocument: await fileToBase64(p.landCoverDocument)
                    })));
                } else if (fileValue instanceof File || fileValue instanceof Blob) {
                    processedData.files[key] = await fileToBase64(fileValue)
                }
            }
        }

        const id = await queueSubmission(processedData)
        console.log('Submission queued for sync:', id)
        return { success: true, queued: true, id }
    } catch (error) {
        console.error('Failed to queue submission:', error)
        return { success: false, error: error.message }
    }
}

// Process all pending submissions
let isSyncing = false
export const syncPendingSubmissions = async () => {
    if (isSyncing) return { synced: 0, failed: 0, total: 0, message: 'Sync already in progress' }
    if (!isOnline()) return { synced: 0, failed: 0, total: 0, message: 'Offline' }

    isSyncing = true
    let synced = 0
    let failed = 0
    let pending = []

    try {
        pending = await getPendingSubmissions()
        if (pending.length === 0) return { synced: 0, failed: 0, total: 0 }

        // Filter pending, failed, or stuck 'syncing' submissions
        const toSync = pending.filter(s => s.status === 'pending' || s.status === 'failed' || s.status === 'syncing')
        if (toSync.length === 0) {
            console.log('No pending submissions to sync')
            return { synced: 0, failed: 0, total: 0 }
        }

        console.log(`Syncing ${toSync.length} pending submissions...`)

        for (const submission of toSync) {
            try {
                // Update status to syncing
                await updateSubmissionStatus(submission.id, 'syncing')

                // Reconstruct FormData from saved plain object
                const formData = new FormData()

                // Add form fields
                if (submission.formData) {
                    Object.keys(submission.formData).forEach(key => {
                        const value = submission.formData[key]
                        if (value !== null && value !== undefined) {
                            formData.append(key, value)
                        }
                    })
                }

                // Add files with filenames (crucial for backend GCS upload)
                if (submission.files) {
                    // Handle Module 3 Multiple Parcels
                    if (submission.files.parcelDocuments && Array.isArray(submission.files.parcelDocuments)) {
                        submission.files.parcelDocuments.forEach((p, index) => {
                            const farmerPhoto = base64ToFile(p.farmerPhoto);
                            const aadharCard = base64ToFile(p.aadharCard);
                            const agreement = base64ToFile(p.agreement);
                            const landCoverDocument = base64ToFile(p.landCoverDocument);

                            if (farmerPhoto) formData.append(`photo_${index}`, farmerPhoto, `farmer_${index}.jpg`);
                            if (aadharCard) formData.append(`aadharCard_${index}`, aadharCard, `aadhar_${index}.jpg`);
                            if (agreement) formData.append(`agreement_${index}`, agreement, `agreement_${index}.jpg`);
                            if (landCoverDocument) formData.append(`landCoverDocument_${index}`, landCoverDocument, `landcover_${index}.jpg`);
                        });
                    }

                    // Handle Module 1 (Fallback for older queued items)
                    const reconstructedFiles = {}
                    for (const key of Object.keys(submission.files)) {
                        if (key !== 'parcelDocuments' && submission.files[key]) {
                            reconstructedFiles[key] = submission.files[key].data 
                                ? base64ToFile(submission.files[key]) 
                                : submission.files[key]
                        }
                    }

                    // Module 1 Files
                    if (reconstructedFiles.attendanceSheet) {
                        formData.append('attendanceSheet', reconstructedFiles.attendanceSheet, 'attendance.jpg')
                    }
                    if (reconstructedFiles.fcfBanner) {
                        formData.append('fcfBanner', reconstructedFiles.fcfBanner, 'banner.jpg')
                    }
                    if (reconstructedFiles.groupPhoto) {
                        formData.append('groupPhoto', reconstructedFiles.groupPhoto, 'meeting_photo.jpg')
                    }
                    // Training Module Files
                    if (reconstructedFiles.participantRegister) {
                        formData.append('participantRegister', reconstructedFiles.participantRegister, 'participant_register.jpg')
                    }
                    if (reconstructedFiles.trainingPhoto) {
                        formData.append('trainingPhoto', reconstructedFiles.trainingPhoto, 'training_photo.jpg')
                    }
                    if (reconstructedFiles.gpsPhoto) {
                        formData.append('gpsPhoto', reconstructedFiles.gpsPhoto, 'gps_photo.jpg')
                    }
                }

                const isTraining = submission.moduleType === 'training'
                // Identify if it's Module 3 (Presence of landParcels field)
                const isModule3 = !isTraining && submission.formData && submission.formData.landParcels;

                // Identify Update Mode (Mod 3: editMode/farmerId, Mod 1: isEdit/meetingId, Training: isEdit/trainingId)
                const isMod3Update = submission.editMode && submission.farmerId;
                const isMod1Update = !isTraining && submission.isEdit && submission.meetingId;
                const isTrainingUpdate = isTraining && submission.isEdit && submission.trainingId;
                const isUpdate = isMod3Update || isMod1Update || isTrainingUpdate;

                // Attempt to submit with timeout
                let response;
                if (isMod3Update) {
                    console.log(`🔄 Syncing Module 3 UPDATE for farmer ${submission.farmerId}...`)
                    response = await api.updateLandParcel(submission.farmerId, formData, { timeout: 30000 })
                } else if (isMod1Update) {
                    console.log(`🔄 Syncing Module 1 UPDATE for meeting ${submission.meetingId}...`)
                    response = await api.updateMeeting(submission.meetingId, formData, { timeout: 30000 })
                } else if (isTrainingUpdate) {
                    console.log(`🔄 Syncing Training UPDATE for record ${submission.trainingId}...`)
                    response = await api.updateTraining(submission.trainingId, formData, { timeout: 30000 })
                } else if (isTraining) {
                    response = await api.submitTraining(formData, { timeout: 30000 })
                } else {
                    response = isModule3
                        ? await api.submitLandParcel(formData, { timeout: 30000 })
                        : await api.submitMeeting(formData, { timeout: 30000 })
                }

                if (response.data.success) {
                    // Remove from queue on success
                    await deletePendingSubmission(submission.id)
                    synced++
                    const moduleLabel = isTraining ? 'Training' : isModule3 ? 'Module 3' : 'Module 1'
                    console.log(`✅ Synced ${isUpdate ? 'UPDATE' : moduleLabel} submission ${submission.id}`)
                } else {
                    console.warn(`⚠️ Backend rejected submission ${submission.id}:`, response.data.message)
                    await updateSubmissionStatus(submission.id, 'failed')
                    failed++
                }
            } catch (error) {
                const errorMsg = error.response?.data?.message || error.message
                console.error(`❌ Failed to sync submission ${submission.id}:`, errorMsg)
                await updateSubmissionStatus(submission.id, 'failed')
                failed++
            }
        }
    } catch (error) {
        console.error('Global sync error:', error)
    } finally {
        isSyncing = false
    }

    return { synced, failed, total: toSync.length }
}

// Get count of pending submissions
export const getPendingCount = async () => {
    try {
        const pending = await getPendingSubmissions()
        return pending.length
    } catch (e) {
        return 0
    }
}

// Listen for online event and auto-sync
if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
        console.log('Connection restored - syncing pending submissions...')
        syncPendingSubmissions().then(result => {
            if (result.synced > 0) {
                console.log(`Successfully synced ${result.synced} submissions`)
                // Optionally show a notification to user
                if ('Notification' in window && Notification.permission === 'granted') {
                    new Notification('Sync Complete', {
                        body: `${result.synced} form(s) submitted successfully`,
                        icon: '/icon-192x192.png'
                    })
                }
            }
        })
    })

    window.addEventListener('offline', () => {
        console.log('Connection lost - submissions will be queued')
    })
}

export default {
    isOnline,
    addToQueue,
    syncPendingSubmissions,
    getPendingCount
}
