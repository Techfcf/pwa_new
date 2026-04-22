import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { Camera, MapPin, User, CheckCircle, RefreshCw, Wifi, WifiOff, UploadCloud, Database } from 'lucide-react';
import { openDB } from 'idb';
import './App.css';

const DB_NAME = 'GeoCaptureDB';
const STORE_NAME = 'submissions';

function App() {
  const [photo, setPhoto] = useState(null);
  const [location, setLocation] = useState({ lat: '', lon: '', name: '' });
  const [selectedName, setSelectedName] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('idle');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [offlineCount, setOfflineCount] = useState(0);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const names = ['Project Alpha', 'Site Survey', 'Field Audit', 'Verification Team', 'Manager Visit'];

  // Initialize IndexedDB
  const initDB = async () => {
    return openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        }
      },
    });
  };

  useEffect(() => {
    startCamera();
    updateOfflineCount();

    const handleOnline = () => { setIsOnline(true); syncData(); };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      stopCamera();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const updateOfflineCount = async () => {
    const db = await initDB();
    const count = await db.count(STORE_NAME);
    setOfflineCount(count);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      console.error("Camera access error:", err);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      canvasRef.current.width = videoRef.current.videoWidth;
      canvasRef.current.height = videoRef.current.videoHeight;
      
      // Mirror the capture to match preview
      context.translate(canvasRef.current.width, 0);
      context.scale(-1, 1);
      
      context.drawImage(videoRef.current, 0, 0);
      setPhoto(canvasRef.current.toDataURL('image/jpeg', 0.8));
      setStatus('ready');
      fetchLocation();
    }
  };

  const fetchLocation = () => {
    setLoading(true);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        let name = "Coordinates Captured";

        if (navigator.onLine) {
          try {
            const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
            name = res.data.display_name || name;
          } catch (err) { console.error("Geocoding failed", err); }
        } else {
          name = "Offline - Location Name Unavailable";
        }

        setLocation({ lat: latitude.toFixed(6), lon: longitude.toFixed(6), name });
        setLoading(false);
      }, () => {
        alert("Enable GPS for better results");
        setLoading(false);
      });
    }
  };

  const saveToLocal = async (data) => {
    const db = await initDB();
    await db.add(STORE_NAME, data);
    updateOfflineCount();
  };

  const syncData = async () => {
    if (!navigator.onLine) return;
    
    const db = await initDB();
    const allSubmissions = await db.getAll(STORE_NAME);
    
    if (allSubmissions.length === 0) return;

    setStatus('syncing');
    for (const sub of allSubmissions) {
      try {
        const fetchRes = await fetch(sub.photo);
        const blob = await fetchRes.blob();
        const formData = new FormData();
        formData.append('photo', blob, 'offline.jpg');
        formData.append('lat', sub.lat);
        formData.append('lon', sub.lon);
        formData.append('locationName', sub.locationName);
        formData.append('userName', sub.userName);

        await axios.post('http://localhost:5000/api/upload', formData);
        await db.delete(STORE_NAME, sub.id);
      } catch (err) {
        console.error("Sync failed for item", sub.id, err);
      }
    }
    updateOfflineCount();
    setStatus('idle');
  };

  const handleSubmit = async () => {
    if (!photo || !selectedName) return alert("Select name and take photo");

    const submissionData = {
      userName: selectedName,
      lat: location.lat,
      lon: location.lon,
      locationName: location.name,
      photo,
      timestamp: new Date()
    };

    if (isOnline) {
      setStatus('uploading');
      try {
        const fetchRes = await fetch(photo);
        const blob = await fetchRes.blob();
        const formData = new FormData();
        formData.append('photo', blob, 'capture.jpg');
        formData.append('lat', location.lat);
        formData.append('lon', location.lon);
        formData.append('locationName', location.name);
        formData.append('userName', selectedName);

        await axios.post('http://localhost:5000/api/upload', formData);
        setStatus('success');
      } catch (err) {
        console.error("Online upload failed, saving offline", err);
        await saveToLocal(submissionData);
        setStatus('offline-saved');
      }
    } else {
      await saveToLocal(submissionData);
      setStatus('offline-saved');
    }

    setTimeout(() => {
      setPhoto(null);
      setStatus('idle');
      startCamera();
    }, 2000);
  };

  return (
    <div className="card">
      <div className="status-bar">
        {isOnline ? (
          <span className="online-tag"><Wifi size={14} /> Online</span>
        ) : (
          <span className="offline-tag"><WifiOff size={14} /> Offline Mode</span>
        )}
        {offlineCount > 0 && (
          <span className="sync-tag"><Database size={14} /> {offlineCount} Pending</span>
        )}
      </div>

      <h1>GeoCapture Pro</h1>
      
      <div className="input-group">
        <label><User size={16} /> User Selection</label>
        <select value={selectedName} onChange={(e) => setSelectedName(e.target.value)}>
          <option value="">-- Select Member --</option>
          {names.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      <div className="camera-container">
        {!photo ? <video ref={videoRef} autoPlay playsInline muted /> : <img src={photo} className="photo-preview" />}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </div>

      {!photo ? (
        <button className="capture-btn" onClick={capturePhoto}>
          <Camera size={20} /> Capture Data
        </button>
      ) : (
        <div className="form-results">
          <div className="info-row">
            <MapPin size={16} color="#38bdf8" />
            <span>{loading ? "Fetching..." : `${location.lat}, ${location.lon}`}</span>
          </div>
          <p className="location-text">{loading ? "Loading address..." : location.name}</p>

          <div className="btn-group">
            <button className="secondary-btn" onClick={() => {setPhoto(null); startCamera();}}>
              <RefreshCw size={18} />
            </button>
            <button className="primary-btn" onClick={handleSubmit} disabled={status === 'uploading'}>
              {status === 'uploading' ? <div className="spinner"></div> : 
               status === 'success' ? <CheckCircle size={20} /> :
               status === 'offline-saved' ? <Database size={20} /> :
               isOnline ? <><UploadCloud size={20} /> Upload to GCS</> : <><Database size={20} /> Save Locally</>}
            </button>
          </div>
        </div>
      )}

      {status === 'syncing' && <div className="sync-overlay">Syncing offline data...</div>}
    </div>
  );
}

export default App;
