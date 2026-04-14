/**
 * Captures GPS coordinates with high accuracy by watching the position for a set time limit.
 * Resolves early if accuracy goes below target (e.g. 5 meters).
 * @param {number} targetAccuracy - Desired accuracy in meters (e.g. 5)
 * @param {number} timeout - Max time to wait in ms (e.g. 10000)
 * @returns {Promise<GeolocationPosition>}
 */
export const getHighAccuracyGPS = (targetAccuracy = 5, timeout = 10000) => {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            return reject(new Error("Geolocation is not supported by your browser"))
        }

        let bestPosition = null
        let watchId = null
        let timeoutId = null

        const cleanup = () => {
            if (watchId !== null) navigator.geolocation.clearWatch(watchId)
            if (timeoutId !== null) clearTimeout(timeoutId)
        }

        const successCb = (position) => {
            // Keep track of the best reading
            if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
                bestPosition = position
            }
            
            // If we hit target accuracy, resolve immediately
            if (position.coords.accuracy <= targetAccuracy) {
                cleanup()
                resolve(bestPosition)
            }
        }

        const errorCb = (error) => {
            // Only reject if we don't have any position at all
            if (!bestPosition) {
                cleanup()
                reject(error)
            }
        }

        watchId = navigator.geolocation.watchPosition(successCb, errorCb, {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 5000 // Timeout for each individual reading attempt
        })

        timeoutId = setTimeout(() => {
            cleanup()
            if (bestPosition) {
                resolve(bestPosition)
            } else {
                reject(new Error("Failed to get GPS signal within timeout period"))
            }
        }, timeout)
    })
}
