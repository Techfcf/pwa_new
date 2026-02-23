import React from 'react'

const HelpModal = ({ onClose }) => {
    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            backdropFilter: 'blur(5px)'
        }} onClick={onClose}>
            <div
                className="glass animate-slide-up"
                style={{
                    width: '100%',
                    maxWidth: '600px',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    padding: '30px',
                    border: '1px solid var(--primary)',
                    boxShadow: '0 0 30px rgba(0, 230, 118, 0.1)'
                }}
                onClick={e => e.stopPropagation()}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '15px' }}>
                    <h2 style={{ color: 'var(--primary)', margin: 0, fontSize: '1.5rem' }}>📚 User Guide</h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'white', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <h3 style={{ color: 'white', marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ background: 'rgba(0, 230, 118, 0.1)', padding: '5px', borderRadius: '50%' }}>🟢</span>
                        Online Mode (Normal)
                    </h3>
                    <ol style={{ color: 'var(--text-secondary)', paddingLeft: '20px', lineHeight: '1.6' }}>
                        <li><strong>Login:</strong> App open karo aur login karo.</li>
                        <li><strong>Project Select:</strong> Dashboard se apna project choose karo.</li>
                        <li><strong>Form Filling:</strong> Form fill karo. Locations (Block, Village) dropdown se select karo.</li>
                        <li><strong>Submit:</strong> Submit button dabao. Data seedha server pe save ho jayega.</li>
                    </ol>
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <h3 style={{ color: 'white', marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ background: 'rgba(255, 107, 107, 0.1)', padding: '5px', borderRadius: '50%' }}>🔴</span>
                        Offline Mode (No Internet)
                    </h3>
                    <p style={{ color: '#aaa', fontSize: '0.9rem', marginBottom: '10px', fontStyle: 'italic' }}>
                        Jab internet na ho (Remote areas mein):
                    </p>
                    <ol style={{ color: 'var(--text-secondary)', paddingLeft: '20px', lineHeight: '1.8' }}>
                        <li><strong>Pehle se Taiyari:</strong> Gaon jane se pehle, jahan net hai wahan ek baar login kar lo. Isse locations download ho jayengi.</li>
                        <li><strong>Form Bharna:</strong> Field mein bina net ke form bharo.
                            <ul style={{ marginTop: '5px', color: '#888' }}>
                                <li>Agar Block/Village dropdown mein nahi hai, toh <strong>"✍️ Type Manually"</strong> par click karke naam type kar do.</li>
                            </ul>
                        </li>
                        <li><strong>Submit (Queue):</strong> Submit karne par msg aayega <em>"Saved to Offline Queue"</em>. Data phone mein save rahega.</li>
                        <li><strong>Automatic Sync:</strong> Jab wapas net area mein aaoge, bas app open karo. Data apne aap server pe upload ho jayega.</li>
                    </ol>
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <h3 style={{ color: 'white', marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <span style={{ background: 'rgba(33, 150, 243, 0.1)', padding: '5px', borderRadius: '50%' }}>📜</span>
                        History Record (Purana Data)
                    </h3>
                    <ul style={{ color: 'var(--text-secondary)', paddingLeft: '20px', lineHeight: '1.6' }}>
                        <li><strong>Submitted Forms:</strong> Jo form server par successfully chale gaye hain, wo yahan dikhenge.</li>
                        <li><strong>Status/Edit:</strong> Aap purane bhare hue forms ko dekh sakte hain aur zarurat padne par <strong>EDIT</strong> bhi kar sakte hain.</li>
                        <li><strong>Pending Data:</strong> Jo offline forms abhi sync nahi hue (phone mein hain), wo "Queue" mein hote hain, History mein sync hone ke baad aayenge.</li>
                    </ul>
                </div>

                <div style={{ padding: '15px', background: 'rgba(255, 235, 59, 0.05)', borderRadius: '8px', border: '1px dashed rgba(255, 235, 59, 0.3)' }}>
                    <h4 style={{ color: '#ffeb3b', margin: '0 0 10px 0' }}>💡 Pro Tip</h4>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
                        Agar location dropdown mein nahi mil rahi, toh tension mat lo. Upar "Text Toggle" button hai, usse manual type kar sakte ho.
                    </p>
                </div>

                <button
                    onClick={onClose}
                    className="beast-btn"
                    style={{ width: '100%', marginTop: '30px' }}
                >
                    Got it!
                </button>
            </div>
        </div>
    )
}

export default HelpModal
