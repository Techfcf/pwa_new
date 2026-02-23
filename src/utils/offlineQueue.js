import api from '../services/api'
import {
    queueSubmission,
    getPendingSubmissions,
    deletePendingSubmission,
    updateSubmissionStatus
} from './indexedDB'

// Check if online
export const isOnline = () => navigator.onLine

// Queue a submission for later sync
export const addToQueue = async (formData) => {
    try {
        const id = await queueSubmission(formData)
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
                    // Module 1 Files
                    if (submission.files.attendanceSheet) {
                        formData.append('attendanceSheet', submission.files.attendanceSheet, 'attendance.jpg')
                    }
                    if (submission.files.fcfBanner) {
                        formData.append('fcfBanner', submission.files.fcfBanner, 'banner.jpg')
                    }
                    if (submission.files.groupPhoto) {
                        formData.append('groupPhoto', submission.files.groupPhoto, 'meeting_photo.jpg')
                    }

                    // Module 3 Files
                    if (submission.files.photo) {
                        formData.append('photo', submission.files.photo, 'farmer_photo.jpg')
                    }
                    if (submission.files.aadharCard) {
                        formData.append('aadharCard', submission.files.aadharCard, 'aadhar.jpg')
                    }
                    if (submission.files.agreement) {
                        formData.append('agreement', submission.files.agreement, 'agreement.jpg')
                    }
                }

                // Identify if it's Module 3 (Presence of landParcels field)
                const isModule3 = submission.formData && submission.formData.landParcels;

                // Identify Update Mode (Mod 3: editMode/farmerId, Mod 1: isEdit/meetingId)
                const isMod3Update = submission.editMode && submission.farmerId;
                const isMod1Update = submission.isEdit && submission.meetingId;
                const isUpdate = isMod3Update || isMod1Update;

                // Attempt to submit with timeout
                let response;
                if (isMod3Update) {
                    console.log(`🔄 Syncing Module 3 UPDATE for farmer ${submission.farmerId}...`)
                    response = await api.updateLandParcel(submission.farmerId, formData, { timeout: 30000 })
                } else if (isMod1Update) {
                    console.log(`🔄 Syncing Module 1 UPDATE for meeting ${submission.meetingId}...`)
                    response = await api.updateMeeting(submission.meetingId, formData, { timeout: 30000 })
                } else {
                    response = isModule3
                        ? await api.submitLandParcel(formData, { timeout: 30000 })
                        : await api.submitMeeting(formData, { timeout: 30000 })
                }

                if (response.data.success) {
                    // Remove from queue on success
                    await deletePendingSubmission(submission.id)
                    synced++
                    console.log(`✅ Synced ${isUpdate ? 'UPDATE' : (isModule3 ? 'Module 3' : 'Module 1')} submission ${submission.id}`)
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
