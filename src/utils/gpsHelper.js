/**
 * Captures GPS coordinates with high accuracy by watching the position for a set time limit.
 * Resolves early if accuracy goes below target (e.g. 5-10 meters).
 * @param {number} targetAccuracy - Desired accuracy in meters (e.g. 10)
 * @param {number} timeout - Max time to wait in ms (e.g. 20000)
 * @returns {Promise<GeolocationPosition>}
 */
export const getHighAccuracyGPS = (targetAccuracy = 10, timeout = 20000) => {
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
            console.log(`GPS reading: ${position.coords.latitude}, ${position.coords.longitude} (Accuracy: ${position.coords.accuracy}m)`);
            
            // Keep track of the best reading
            if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
                bestPosition = position
            }
            
            // If we hit target accuracy (or very close), resolve immediately
            if (position.coords.accuracy <= targetAccuracy) {
                console.log("✓ Target accuracy met. Resolving early.");
                cleanup()
                resolve(bestPosition)
            }
        }

        const errorCb = (error) => {
            console.warn("GPS reading error:", error.message);
            // Only reject if we don't have any position at all
            if (!bestPosition) {
                // We keep waiting for a success reading even if some readings fail
            }
        }

        // Fast Baseline Fetch: Get something immediately while watch initializes
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (!bestPosition || pos.coords.accuracy < bestPosition.coords.accuracy) {
                    bestPosition = pos;
                }
            },
            () => { /* Ignore errors for baseline */ },
            { enableHighAccuracy: true, timeout: 5000, maximumAge: 3000 }
        );

        // Active Watch: Wait for the best possible lock
        watchId = navigator.geolocation.watchPosition(successCb, errorCb, {
            enableHighAccuracy: true,
            maximumAge: 3000, // Allow 3s old cache for speed
            timeout: 10000 // Internal timeout for each point check
        })

        // Global Timeout: Ensure we don't wait forever
        timeoutId = setTimeout(() => {
            cleanup()
            if (bestPosition) {
                console.log(`✓ Timeout reached. Returning best found position (Accuracy: ${bestPosition.coords.accuracy}m)`);
                resolve(bestPosition)
            } else {
                reject(new Error("Failed to get GPS signal within timeout period. Please ensure location is enabled and try again."))
            }
        }, timeout)
    })
}
