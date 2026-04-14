/**
 * Compresses an image file natively in the browser using HTML5 Canvas.
 * Reduces file sizes from MBs down to KBs, crucial for low-bandwidth environments.
 * @param {File} file - Original image file
 * @param {number} maxWidthOrHeight - Maximum dimension (default 1080px)
 * @param {number} quality - JPEG compression quality 0.0 - 1.0 (default 0.7)
 * @returns {Promise<File|Blob>} - The compressed file
 */
export const compressImage = (file, maxWidthOrHeight = 1080, quality = 0.7) => {
    return new Promise((resolve, reject) => {
        // If not an image (e.g. PDF), skip compression
        if (!file.type.match(/image.*/)) {
            return resolve(file)
        }

        const reader = new FileReader()
        reader.readAsDataURL(file)
        reader.onload = event => {
            const img = new Image()
            img.src = event.target.result
            img.onload = () => {
                let width = img.width
                let height = img.height

                // Cap maximum dimensions
                if (width > height) {
                    if (width > maxWidthOrHeight) {
                        height = Math.round((height * maxWidthOrHeight) / width)
                        width = maxWidthOrHeight
                    }
                } else {
                    if (height > maxWidthOrHeight) {
                        width = Math.round((width * maxWidthOrHeight) / height)
                        height = maxWidthOrHeight
                    }
                }

                const canvas = document.createElement('canvas')
                canvas.width = width
                canvas.height = height

                const ctx = canvas.getContext('2d')
                ctx.drawImage(img, 0, 0, width, height)

                // Convert to Blob
                canvas.toBlob(
                    blob => {
                        if (!blob) {
                            return resolve(file) // Fallback to original
                        }
                        // Create a new File from the blob
                        const compressedFile = new File([blob], file.name, {
                            type: 'image/jpeg',
                            lastModified: Date.now()
                        })
                        resolve(compressedFile)
                    },
                    'image/jpeg', // Force jpeg format for best compression
                    quality
                )
            }
            img.onerror = (err) => resolve(file) // Fallback to original on error
        }
        reader.onerror = (err) => resolve(file) // Fallback on reader error
    })
}
