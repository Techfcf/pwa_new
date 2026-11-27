import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Camera, MapPin, RefreshCw, Upload, CheckCircle, AlertCircle, RotateCcw, ArrowLeft } from 'lucide-react';
import api from '../services/api';
import { getCachedData, cacheData } from '../utils/indexedDB';
import '../styles/geoPhoto.css';

const API_ENDPOINTS = [
    import.meta.env.VITE_GEO_PHOTO_API_URL || 'https://module1-survey-backend-git-13977221722.asia-south1.run.app',
    'https://module1-survey-backend-git-13977221722.asia-south1.run.app',
    'https://module1-survey-backend-13977221722.asia-south1.run.app'
];
const API_KEY = import.meta.env.VITE_GEO_PHOTO_API_KEY || 'AIzaSyDYMH6FgbM5lphawDk1vc_DNipWXX_ITOU';

const GeoPhotoPage = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [stream, setStream] = useState(null);
    const [photoDataUrl, setPhotoDataUrl] = useState(null);
    const [location, setLocation] = useState({ lat: null, lon: null, accuracy: null, address: '' });
    const [locating, setLocating] = useState(false);
    const [locationError, setLocationError] = useState(null);
    const [projects, setProjects] = useState([]);
    const [loadingProjects, setLoadingProjects] = useState(true);
    const [projectName, setProjectName] = useState('');
    const [userName, setUserName] = useState(user?.email ? user.email.split('@')[0] : 'Field Agent');
    const [remarks, setRemarks] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState(false);
    const [submitError, setSubmitError] = useState(null);

    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const fileInputRef = useRef(null);
    const rawImageRef = useRef(null);

    useEffect(() => {
        startCamera();
        fetchGPSLocation();
        return () => stopCamera();
    }, []);

    useEffect(() => {
        if (!user) return;

        const fetchProjects = async () => {
            const cacheKey = `projects_${user.email}`;

            // Load from IndexedDB cache first
            try {
                const cachedProjects = await getCachedData(cacheKey);
                if (cachedProjects && cachedProjects.length > 0) {
                    setProjects(cachedProjects);
                    const firstProjName = cachedProjects[0].project_name || cachedProjects[0].projects || cachedProjects[0].project_code || '';
                    setProjectName(prev => prev || firstProjName);
                    setLoadingProjects(false);
                }
            } catch (e) {
                console.warn('Cache read error:', e);
            }

            try {
                const projRes = await api.getProjects(user.email);
                let data = projRes.data.projects || [];

                // Role-based filtering: admins see all, others see only assigned projects
                if (user.role !== 'admin') {
                    const userProjectIds = user.project_ids;
                    const userProjectCodes = user.project_codes || (user.project_code ? [user.project_code] : []);

                    if (Array.isArray(userProjectIds) && userProjectIds.length > 0) {
                        data = data.filter(p => userProjectIds.includes(p.id) || userProjectCodes.includes(p.project_code));
                    } else if (userProjectCodes.length > 0) {
                        data = data.filter(p => userProjectCodes.includes(p.project_code));
                    } else {
                        data = [];
                    }
                }

                setProjects(data);
                if (data.length > 0) {
                    setProjectName(prev => {
                        const exists = data.some(p => (p.project_name || p.projects || p.project_code) === prev);
                        return exists ? prev : (data[0].project_name || data[0].projects || data[0].project_code);
                    });
                } else {
                    setProjectName('');
                }

                // Update cache
                await cacheData(cacheKey, data);
            } catch (error) {
                console.error('Failed to fetch projects for GeoPhoto:', error);
            } finally {
                setLoadingProjects(false);
            }
        };

        fetchProjects();
    }, [user]);

    const startCamera = async () => {
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: false
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }
        } catch (err) {
            console.warn('Camera stream warning:', err.message);
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach((track) => track.stop());
            setStream(null);
        }
    };

    const fetchGPSLocation = () => {
        if (!navigator.geolocation) {
            setLocationError('Geolocation is not supported by your browser.');
            return;
        }
        setLocating(true);
        setLocationError(null);

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                const accuracy = position.coords.accuracy;

                let address = `Lat: ${lat.toFixed(6)}, Lon: ${lon.toFixed(6)}`;
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`);
                    const data = await res.json();
                    if (data && data.display_name) {
                        address = data.display_name;
                    }
                } catch (e) {
                    console.warn('Reverse geocode fallback:', e);
                }

                setLocation({ lat, lon, accuracy, address });
                setLocating(false);
            },
            (err) => {
                console.error('GPS error:', err);
                setLocationError(`GPS error: ${err.message}. Please enable location permissions.`);
                setLocating(false);
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    };

    // Helper to wrap text cleanly within maxWidth on canvas
    const wrapCanvasText = (ctx, text, maxWidth) => {
        if (!text) return [];
        const words = String(text).split(/\s+/);
        const lines = [];
        let currentLine = '';

        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            const testWidth = ctx.measureText(testLine).width;

            if (testWidth > maxWidth && currentLine) {
                lines.push(currentLine);
                currentLine = word;
                while (ctx.measureText(currentLine).width > maxWidth && currentLine.length > 5) {
                    let cut = Math.floor(currentLine.length * (maxWidth / ctx.measureText(currentLine).width));
                    if (cut <= 0) cut = 1;
                    lines.push(currentLine.substring(0, cut));
                    currentLine = currentLine.substring(cut);
                }
            } else {
                currentLine = testLine;
            }
        }
        if (currentLine) {
            lines.push(currentLine);
        }
        return lines;
    };

    const applyWatermark = (ctx, width, height, currentRemarks, currentProject, currentOfficer, currentLoc) => {
        const remarksText = (currentRemarks !== undefined ? currentRemarks : remarks) || '';
        const projectText = (currentProject !== undefined ? currentProject : projectName) || 'General';
        const officerText = (currentOfficer !== undefined ? currentOfficer : userName) || 'Field Agent';
        const locObj = currentLoc !== undefined ? currentLoc : location;

        const isWide = width >= 540;
        const fontSize = Math.max(13, Math.round(width * 0.024));
        const lineHeight = fontSize + 7;
        const padding = Math.max(10, Math.round(width * 0.016));

        const timestamp = new Date().toLocaleString('en-IN');
        const coordLine = `GPS: ${locObj.lat ? locObj.lat.toFixed(6) : 'N/A'}, ${locObj.lon ? locObj.lon.toFixed(6) : 'N/A'}`;
        const timeLine = `Date: ${timestamp}`;
        const userLine = `Officer: ${officerText}  |  Project: ${projectText}`;

        ctx.font = `bold ${fontSize}px Arial, sans-serif`;

        if (isWide) {
            // 2-Column Split Layout:
            // Left Column (Location, GPS, Date, Officer)
            // Right Column (Field Remarks / Observations)
            const leftWidth = Math.round(width * 0.58);
            const rightX = leftWidth + padding;
            const rightWidth = width - rightX - padding;

            // Wrap address for left column
            const address = locObj.address || 'GPS Tagged Location';
            const addrLines = wrapCanvasText(ctx, address, leftWidth - padding * 2 - 10).slice(0, 3);
            const leftLines = [coordLine, timeLine, userLine, ...addrLines];

            // Wrap remarks for right column
            const remarkLines = wrapCanvasText(ctx, remarksText.trim() || '(No remarks entered)', rightWidth - 5).slice(0, 6);

            // Compute banner height dynamically from content lines
            const maxContentLines = Math.max(leftLines.length, remarkLines.length + 1);
            const bannerHeight = padding * 2 + maxContentLines * lineHeight + 6;
            const bannerY = height - bannerHeight;

            // 1. Dark semi-transparent background
            ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
            ctx.fillRect(0, bannerY, width, bannerHeight);

            // 2. Cyan top accent line
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(0, bannerY, width, 2.5);

            // 3. Left vertical accent bar
            ctx.fillStyle = '#0284c7';
            ctx.fillRect(0, bannerY, 5, bannerHeight);

            // 4. Vertical dividing line separating Location (Left) and Remarks (Right)
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(leftWidth, bannerY + 6);
            ctx.lineTo(leftWidth, height - 6);
            ctx.stroke();

            // 5. Render Left Column (Location & Metadata)
            ctx.textBaseline = 'top';
            leftLines.forEach((line, i) => {
                const y = bannerY + padding + i * lineHeight;
                if (i === 0) ctx.fillStyle = '#7dd3fc';       // Cyan for GPS
                else if (i === 1) ctx.fillStyle = '#a3e635';  // Lime for Date
                else if (i === 2) ctx.fillStyle = '#ffffff';  // White for Officer & Project
                else ctx.fillStyle = '#cbd5e1';               // Light slate for Address
                ctx.fillText(line, 14, y, leftWidth - 24);
            });

            // 6. Render Right Column (Remarks / Observations)
            const rightStartY = bannerY + padding;
            // Remark header with warm amber/gold color
            ctx.fillStyle = '#fbbf24';
            ctx.fillText('💬 REMARKS / OBSERVATION:', rightX, rightStartY, rightWidth);

            // Remark content lines in crisp white (or dimmed if empty)
            ctx.fillStyle = remarksText.trim() ? '#ffffff' : '#94a3b8';
            remarkLines.forEach((line, i) => {
                const y = rightStartY + (i + 1) * lineHeight;
                ctx.fillText(line, rightX, y, rightWidth);
            });
        } else {
            // Single column fallback for very narrow portrait photos
            const address = locObj.address || 'GPS Tagged Location';
            const addrLines = wrapCanvasText(ctx, address, width - padding * 2 - 20).slice(0, 2);
            const remarkLines = wrapCanvasText(ctx, `Remark: ${remarksText.trim() || '-'}`, width - padding * 2 - 20).slice(0, 3);
            const allLines = [coordLine, timeLine, userLine, ...addrLines, ...remarkLines];

            const bannerHeight = padding * 2 + allLines.length * lineHeight + 4;
            const bannerY = height - bannerHeight;

            ctx.fillStyle = 'rgba(8, 12, 22, 0.85)';
            ctx.fillRect(0, bannerY, width, bannerHeight);

            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(0, bannerY, width, 2);
            ctx.fillRect(0, bannerY, 5, bannerHeight);

            ctx.textBaseline = 'top';
            allLines.forEach((line, i) => {
                const y = bannerY + padding + i * lineHeight;
                if (i === 0) ctx.fillStyle = '#7dd3fc';
                else if (i === 1) ctx.fillStyle = '#a3e635';
                else if (i >= allLines.length - remarkLines.length) ctx.fillStyle = '#fbbf24';
                else ctx.fillStyle = '#ffffff';
                ctx.fillText(line, 14, y, width - 20);
            });
        }
    };

    const capturePhotoFromVideo = () => {
        if (!videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        // Keep raw un-watermarked canvas so watermark can re-render live when remarks change
        const rawCanvas = document.createElement('canvas');
        rawCanvas.width = canvas.width;
        rawCanvas.height = canvas.height;
        rawCanvas.getContext('2d').drawImage(canvas, 0, 0);
        rawImageRef.current = rawCanvas;

        applyWatermark(ctx, canvas.width, canvas.height, remarks, projectName, userName, location);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoDataUrl(dataUrl);
    };

    const handleFileInput = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = canvasRef.current || document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);

                // Keep raw un-watermarked copy
                const rawCanvas = document.createElement('canvas');
                rawCanvas.width = canvas.width;
                rawCanvas.height = canvas.height;
                rawCanvas.getContext('2d').drawImage(img, 0, 0);
                rawImageRef.current = rawCanvas;

                applyWatermark(ctx, canvas.width, canvas.height, remarks, projectName, userName, location);

                const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
                setPhotoDataUrl(dataUrl);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    };

    // Live update watermark on photo whenever remarks, project, officer, or location changes
    useEffect(() => {
        if (!rawImageRef.current || !canvasRef.current) return;
        const rawCanvas = rawImageRef.current;
        const canvas = canvasRef.current;
        canvas.width = rawCanvas.width;
        canvas.height = rawCanvas.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(rawCanvas, 0, 0);
        applyWatermark(ctx, canvas.width, canvas.height, remarks, projectName, userName, location);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoDataUrl(dataUrl);
    }, [remarks, projectName, userName, location]);


    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!photoDataUrl) {
            setSubmitError('Please capture or select a photo first.');
            return;
        }

        setSubmitting(true);
        setSubmitError(null);

        try {
            const blob = await (await fetch(photoDataUrl)).blob();
            const formData = new FormData();
            formData.append('photo', blob, `capture_${Date.now()}.jpg`);
            formData.append('project_name', projectName);
            formData.append('user_name', userName);
            formData.append('lat', location.lat || '');
            formData.append('lon', location.lon || '');
            formData.append('location_name', location.address || 'Captured Location');
            formData.append('remarks', remarks);

            let lastError = null;
            let uploaded = false;

            for (const baseUrl of API_ENDPOINTS) {
                try {
                    const res = await fetch(`${baseUrl}/api/photos`, {
                        method: 'POST',
                        headers: {
                            Authorization: `Bearer ${API_KEY}`,
                            'x-api-key': API_KEY,
                        },
                        body: formData,
                    });

                    const data = await res.json();
                    if (data.success) {
                        uploaded = true;
                        setSubmitSuccess(true);
                        // ✅ Auto-save to phone gallery after successful DB upload
                        await downloadPhotoToGallery(photoDataUrl);
                        setTimeout(() => {
                            resetForm();
                            startCamera();
                        }, 2000);
                        break;
                    } else {
                        lastError = data.message || 'Failed to upload photo.';
                    }
                } catch (err) {
                    lastError = err.message;
                }
            }

            if (!uploaded) {
                setSubmitError('Upload error: ' + lastError);
            }
        } catch (err) {
            setSubmitError('Upload error: ' + err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const downloadPhotoToGallery = async (dataUrl) => {
        const filename = `GeoPhoto_${projectName.replace(/\s+/g, '_')}_${new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19)}.jpg`;

        try {
            // Convert dataUrl to Blob
            const response = await fetch(dataUrl);
            const blob = await response.blob();

            // ✅ Try Web Share API first (iOS Safari + Android Chrome)
            if (navigator.share && navigator.canShare) {
                const file = new File([blob], filename, { type: 'image/jpeg' });
                const shareData = { files: [file], title: 'Geo Tagged Photo', text: `Geo Photo - ${projectName}` };
                if (navigator.canShare(shareData)) {
                    await navigator.share(shareData);
                    return; // Success via Web Share
                }
            }

            // ✅ Fallback: anchor download (Android Chrome / Desktop)
            const blobUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);

        } catch (err) {
            console.warn('Gallery save fallback:', err);
            // Last resort: open in new tab so user can long-press save
            const w = window.open();
            if (w) {
                w.document.write(`<img src="${dataUrl}" style="max-width:100%" /><p style="font-family:sans-serif;text-align:center;color:#666">Long-press image to save to gallery</p>`);
            }
        }
    };

    const resetForm = () => {
        rawImageRef.current = null;
        setPhotoDataUrl(null);
        setRemarks('');
        setSubmitSuccess(false);
        setSubmitError(null);
    };


    return (
        <div className="app-container" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg-dark)' }}>
            {/* Beast Header */}
            <header className="header-beast animate-slide-up" style={{ flexShrink: 0, flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <button
                        onClick={() => navigate('/')}
                        className="glass"
                        style={{ padding: '8px 12px', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', border: '1px solid var(--primary)', borderRadius: '8px' }}
                    >
                        <ArrowLeft size={16} /> BACK
                    </button>
                    <div>
                        <div className="logo-text" style={{ fontSize: '1.2rem' }}>📸 GEO-PHOTO CAPTURE</div>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>Field Surveillance & GPS Location Tagging</p>
                    </div>
                </div>
                <button
                    onClick={logout}
                    className="glass"
                    style={{ padding: '6px 12px', color: '#ff6b6b', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                >
                    LOGOUT
                </button>
            </header>

            {/* Main Pure Capture Layout */}
            <div style={{ flex: 1, maxWidth: '800px', width: '100%', margin: '0 auto', padding: '0 15px 30px 15px' }}>
                <div className="beast-card animate-slide-up" style={{ padding: '24px', borderLeft: '4px solid #38bdf8' }}>

                    {/* GPS Status Card */}
                    <div className="geo-gps-info-card" style={{ marginBottom: '20px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <MapPin size={20} style={{ color: location.lat ? '#00e676' : '#ffab40' }} />
                                <span style={{ fontWeight: 'bold', color: '#ffffff', fontSize: '0.9rem' }}>GPS LOCATION STATUS</span>
                            </div>
                            <button
                                type="button"
                                className="geo-btn-refresh-gps"
                                onClick={fetchGPSLocation}
                                disabled={locating}
                                style={{ color: '#38bdf8' }}
                            >
                                <RefreshCw size={14} className={locating ? 'spin' : ''} /> {locating ? 'Locating...' : 'Refresh GPS'}
                            </button>
                        </div>
                        {location.lat ? (
                            <div style={{ marginTop: '8px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                <p><strong style={{ color: '#ffffff' }}>Latitude:</strong> {location.lat.toFixed(6)} | <strong style={{ color: '#ffffff' }}>Longitude:</strong> {location.lon.toFixed(6)}</p>
                                <p style={{ fontSize: '0.75rem', marginTop: '4px', color: '#94a3b8' }}>📍 {location.address}</p>
                            </div>
                        ) : (
                            <p style={{ fontSize: '0.8rem', color: '#ffab40', marginTop: '6px' }}>
                                {locating ? 'Fetching GPS position...' : locationError || 'Click Refresh GPS to fetch high accuracy location.'}
                            </p>
                        )}
                    </div>

                    {/* Camera / Photo Section */}
                    <div style={{ marginBottom: '25px' }}>
                        {!photoDataUrl ? (
                            <div className="geo-video-container" style={{ height: '320px', borderRadius: '16px', border: '1px dashed rgba(255,255,255,0.2)' }}>
                                {stream ? (
                                    <video ref={videoRef} autoPlay playsInline muted className="geo-video-feed" />
                                ) : (
                                    <div className="geo-camera-placeholder">
                                        <Camera size={56} style={{ color: '#38bdf8', opacity: 0.8 }} />
                                        <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>Live Camera Preview</p>
                                    </div>
                                )}
                                <canvas ref={canvasRef} style={{ display: 'none' }} />

                                <div className="geo-camera-actions" style={{ gap: '12px' }}>
                                    {stream && (
                                        <button type="button" className="geo-btn-snap" onClick={capturePhotoFromVideo} style={{ fontSize: '0.9rem', padding: '10px 20px' }}>
                                            📸 Snap Geo Photo
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        className="geo-btn-file-upload"
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <Upload size={16} /> Select Photo File
                                    </button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        capture="environment"
                                        style={{ display: 'none' }}
                                        onChange={handleFileInput}
                                    />
                                </div>
                            </div>
                        ) : (
                            <div className="geo-photo-preview-container">
                                <img src={photoDataUrl} alt="Geo Tagged Capture" className="geo-captured-preview" style={{ maxHeight: '350px' }} />
                                <div style={{
                                    margin: '8px 0 10px 0',
                                    padding: '6px 12px',
                                    background: 'rgba(56, 189, 248, 0.08)',
                                    borderRadius: '8px',
                                    border: '1px solid rgba(56, 189, 248, 0.25)',
                                    fontSize: '0.78rem',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '6px'
                                }}>
                                    <span style={{ color: '#94a3b8' }}>
                                        📍 <strong>Left:</strong> Location & GPS
                                    </span>
                                    <span style={{ color: remarks ? '#fbbf24' : '#64748b', fontWeight: '600' }}>
                                        💬 <strong>Right:</strong> {remarks ? `"${remarks.substring(0, 30)}${remarks.length > 30 ? '...' : ''}"` : '(Type observation below to stamp on photo)'}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', gap: '10px', marginTop: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                    <button
                                        type="button"
                                        className="geo-btn-retake"
                                        onClick={() => { rawImageRef.current = null; setPhotoDataUrl(null); startCamera(); }}
                                    >
                                        <RotateCcw size={16} /> Retake Photo
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => downloadPhotoToGallery(photoDataUrl)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            padding: '8px 16px',
                                            borderRadius: '8px',
                                            border: '1px solid #22c55e',
                                            background: 'rgba(34,197,94,0.12)',
                                            color: '#22c55e',
                                            fontWeight: 'bold',
                                            fontSize: '0.85rem',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        📥 Save to Gallery
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Metadata Form */}
                    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 'bold', marginBottom: '6px', textTransform: 'uppercase' }}>
                                Project Name *
                            </label>
                            <select
                                value={projectName}
                                onChange={(e) => setProjectName(e.target.value)}
                                className="geo-form-input"
                                style={{ background: '#161b22', color: '#ffffff', border: '1px solid rgba(255,255,255,0.15)', height: '42px' }}
                                required
                                disabled={loadingProjects || projects.length === 0}
                            >
                                {loadingProjects ? (
                                    <option value="">Loading assigned projects...</option>
                                ) : projects.length === 0 ? (
                                    <option value="">No assigned projects found</option>
                                ) : (
                                    projects.map((p) => {
                                        const name = p.project_name || p.projects || p.project_code;
                                        return (
                                            <option key={p.project_code || p.id || name} value={name}>
                                                {name} {p.project_code ? `(${p.project_code})` : ''}
                                            </option>
                                        );
                                    })
                                )}
                            </select>
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 'bold', marginBottom: '6px', textTransform: 'uppercase' }}>
                                Field Officer / CRP Name *
                            </label>
                            <input
                                type="text"
                                value={userName}
                                onChange={(e) => setUserName(e.target.value)}
                                className="geo-form-input"
                                style={{ background: '#161b22', color: '#ffffff', border: '1px solid rgba(255,255,255,0.15)', height: '42px' }}
                                placeholder="Enter your name"
                                required
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 'bold', marginBottom: '6px', textTransform: 'uppercase' }}>
                                Field Remarks / Observations
                            </label>
                            <textarea
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                className="geo-form-textarea"
                                style={{ background: '#161b22', color: '#ffffff', border: '1px solid rgba(255,255,255,0.15)' }}
                                placeholder="Enter notes about land parcel, crop status, or surveillance comments..."
                                rows={3}
                            />
                        </div>

                        {submitError && (
                            <div className="geo-submit-alert geo-alert-error">
                                <AlertCircle size={18} />
                                <span>{submitError}</span>
                            </div>
                        )}

                        {submitSuccess && (
                            <div className="geo-submit-alert geo-alert-success">
                                <CheckCircle size={18} />
                                <span>✅ Geo Photo uploaded to Portal & saved to your Gallery!</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="beast-btn-primary"
                            disabled={submitting || !photoDataUrl}
                            style={{
                                marginTop: '10px',
                                height: '48px',
                                fontSize: '1rem',
                                fontWeight: 'bold',
                                background: photoDataUrl ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : '#334155',
                                cursor: photoDataUrl ? 'pointer' : 'not-allowed',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px'
                            }}
                        >
                            {submitting ? 'UPLOADING TO PORTAL...' : '📸 SUBMIT GEO-TAGGED PHOTO'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default GeoPhotoPage;
