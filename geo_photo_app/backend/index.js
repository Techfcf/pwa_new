const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const { Storage } = require('@google-cloud/storage');
require('dotenv').config();

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(express.json());

// GCS Configuration (Matching backend_module3 logic)
let storage;
let bucket;

try {
    if (process.env.GCS_KEY_FILE) {
        storage = new Storage({ keyFilename: process.env.GCS_KEY_FILE });
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        storage = new Storage();
    } else {
        storage = new Storage();
    }
    bucket = storage.bucket("geo_crp_photo");
    console.log("GCS initialized successfully using bucket: geo_crp_photo");
} catch (err) {
    console.error("GCS initialization error:", err.message);
}

// Multer storage in memory
const multerStorage = multer.memoryStorage();
const upload = multer({ storage: multerStorage });

// API Endpoints
app.post('/api/upload', upload.single('photo'), async (req, res) => {
    try {
        const { lat, lon, locationName, userName } = req.body;
        
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No photo uploaded' });
        }

        if (!bucket) {
            return res.status(500).json({ success: false, message: 'GCS not initialized' });
        }

        const fileName = `${Date.now()}-${req.file.originalname}`;
        const blob = bucket.file(`geo_photos/${fileName}`);
        const blobStream = blob.createWriteStream({
            resumable: false,
            contentType: req.file.mimetype,
        });

        blobStream.on('error', (err) => {
            console.error('GCS upload error:', err);
            res.status(500).json({ success: false, message: 'Upload to GCS failed' });
        });

        blobStream.on('finish', () => {
            const publicUrl = `https://storage.googleapis.com/${bucket.name}/${blob.name}`;
            const newSubmission = {
                id: Date.now(),
                userName,
                lat,
                lon,
                locationName,
                photoUrl: publicUrl,
                timestamp: new Date()
            };

            console.log('Saved to GCS Bucket (onboarding_tools_data):', fileName);

            res.status(200).json({
                success: true,
                message: 'Data uploaded to GCS successfully',
                data: newSubmission
            });
        });

        blobStream.end(req.file.buffer);

    } catch (error) {
        console.error('Server error:', error);
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

app.get('/api/submissions', (req, res) => {
    // In a real app, you would fetch from DB here
    res.status(200).json([]);
});

app.listen(PORT, () => {
    console.log(`Backend synchronized with backend_module3 config running on http://localhost:${PORT}`);
});
