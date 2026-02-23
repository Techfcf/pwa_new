// IndexedDB utility for offline storage
const DB_NAME = 'FCF_Survey_DB'
const DB_VERSION = 1

const STORES = {
    DRAFTS: 'drafts',
    PENDING_SUBMISSIONS: 'pending_submissions',
    CACHED_DATA: 'cached_data'
}

// Initialize IndexedDB
export const initDB = () => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION)

        request.onerror = () => reject(request.error)
        request.onsuccess = () => resolve(request.result)

        request.onupgradeneeded = (event) => {
            const db = event.target.result

            // Create object stores if they don't exist
            if (!db.objectStoreNames.contains(STORES.DRAFTS)) {
                db.createObjectStore(STORES.DRAFTS, { keyPath: 'id', autoIncrement: true })
            }

            if (!db.objectStoreNames.contains(STORES.PENDING_SUBMISSIONS)) {
                const pendingStore = db.createObjectStore(STORES.PENDING_SUBMISSIONS, {
                    keyPath: 'id',
                    autoIncrement: true
                })
                pendingStore.createIndex('timestamp', 'timestamp', { unique: false })
            }

            if (!db.objectStoreNames.contains(STORES.CACHED_DATA)) {
                db.createObjectStore(STORES.CACHED_DATA, { keyPath: 'key' })
            }
        }
    })
}

// Generic add function
export const addItem = async (storeName, item) => {
    const db = await initDB()
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite')
        const store = transaction.objectStore(storeName)
        const request = store.add(item)

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

// Generic get all function
export const getAllItems = async (storeName) => {
    const db = await initDB()
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly')
        const store = transaction.objectStore(storeName)
        const request = store.getAll()

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

// Generic get by id
export const getItem = async (storeName, id) => {
    const db = await initDB()
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readonly')
        const store = transaction.objectStore(storeName)
        const request = store.get(id)

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

// Generic update function
export const updateItem = async (storeName, item) => {
    const db = await initDB()
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite')
        const store = transaction.objectStore(storeName)
        const request = store.put(item)

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

// Generic delete function
export const deleteItem = async (storeName, id) => {
    const db = await initDB()
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite')
        const store = transaction.objectStore(storeName)
        const request = store.delete(id)

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

// Clear entire store
export const clearStore = async (storeName) => {
    const db = await initDB()
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([storeName], 'readwrite')
        const store = transaction.objectStore(storeName)
        const request = store.clear()

        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
    })
}

// Specific functions for drafts
export const saveDraft = (draftData) => {
    return addItem(STORES.DRAFTS, {
        ...draftData,
        savedAt: new Date().toISOString()
    })
}

export const getDrafts = () => getAllItems(STORES.DRAFTS)

export const deleteDraft = (id) => deleteItem(STORES.DRAFTS, id)

// Specific functions for pending submissions
export const queueSubmission = (submissionData) => {
    return addItem(STORES.PENDING_SUBMISSIONS, {
        ...submissionData,
        timestamp: Date.now(),
        status: 'pending'
    })
}

export const getPendingSubmissions = () => getAllItems(STORES.PENDING_SUBMISSIONS)

export const deletePendingSubmission = (id) => deleteItem(STORES.PENDING_SUBMISSIONS, id)

export const updateSubmissionStatus = (id, status) => {
    return getItem(STORES.PENDING_SUBMISSIONS, id).then(item => {
        if (item) {
            return updateItem(STORES.PENDING_SUBMISSIONS, { ...item, status })
        }
    })
}

// Cache data functions
export const cacheData = (key, data) => {
    return updateItem(STORES.CACHED_DATA, {
        key,
        data,
        cachedAt: new Date().toISOString()
    })
}

export const getCachedData = async (key) => {
    const item = await getItem(STORES.CACHED_DATA, key)
    return item?.data
}

export { STORES }
