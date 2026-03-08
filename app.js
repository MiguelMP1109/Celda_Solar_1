// Configuración
const CONFIG = {
    SHEET_ID: '1w3VQu3fhiksM0n7D15r7bcqUX3TtuJWPgHyQHVJcP_E', // Reemplaza con tu ID de hoja
    API_KEY: 'AIzaSyBzd5WVHsEIgSbc3vF1MKr_M3PKD92aL-o',   // Reemplaza con tu clave API
    RANGE: 'Celda Solar!A2:H10',           // Rango de datos
    BACKEND_URL: 'http://localhost:3000' // URL de tu backend (opcional)
};

// Estado de la aplicación
let isOnline = navigator.onLine;
let cachedData = [];

// Registrar Service Worker
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
        .then(() => console.log('✓ Service Worker registrado'))
        .catch(err => console.error('✗ Error en Service Worker:', err));
}

// Escuchar cambios de conexión
window.addEventListener('online', () => {
    isOnline = true;
    updateConnectionStatus();
    syncData();
});

window.addEventListener('offline', () => {
    isOnline = false;
    updateConnectionStatus();
});

// Actualizar estado de conexión
function updateConnectionStatus() {
    const statusEl = document.getElementById('connectionStatus');
    if (isOnline) {
        statusEl.textContent = 'En línea';
        statusEl.classList.remove('offline');
    } else {
        statusEl.textContent = 'Offline';
        statusEl.classList.add('offline');
    }
}

// Cargar datos de Google Sheets
async function loadData() {
    try {
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SHEET_ID}/values/${CONFIG.RANGE}?key=${CONFIG.API_KEY}`;
        
        const response = await fetch(url);
        if (!response.ok) throw new Error('Error al cargar datos');
        
        const data = await response.json();
        const values = data.values || [];
        
        cachedData = values.slice(1); // Omitir encabezados
        displayData(cachedData);
        
        // Guardar en localStorage para offline
        localStorage.setItem('cachedData', JSON.stringify(cachedData));
        
    } catch (error) {
        console.error('Error:', error);
        loadCachedData();
    }
}

// Cargar datos en caché
function loadCachedData() {
    const cached = localStorage.getItem('cachedData');
    if (cached) {
        cachedData = JSON.parse(cached);
        displayData(cachedData);
    }
}

// Mostrar datos en la UI
function displayData(data) {
    const dataList = document.getElementById('dataList');
    
    if (data.length === 0) {
        dataList.innerHTML = '<p>No hay datos aún</p>';
        return;
    }
    
    dataList.innerHTML = data.map((row, index) => `
        <div class="data-item">
            <h3>${row[0] || 'Sin nombre'}</h3>
            <p><strong>Email:</strong> ${row[1] || 'N/A'}</p>
            <p><strong>Mensaje:</strong> ${row[2] || 'N/A'}</p>
            <p style="font-size: 11px; color: #999; margin-top: 8px;">
                ${row[3] || 'Fecha no disponible'}
            </p>
        </div>
    `).join('');
}

// Enviar datos a Google Sheets
document.getElementById('dataForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const nombre = document.getElementById('nombre').value;
    const email = document.getElementById('email').value;
    const mensaje = document.getElementById('mensaje').value;
    const timestamp = new Date().toLocaleString('es-ES');
    
    const formMessage = document.getElementById('formMessage');
    
    if (isOnline) {
        try {
            // Opción 1: Usar backend (recomendado para seguridad)
            const response = await fetch(`${CONFIG.BACKEND_URL}/api/sheets/append`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre, email, mensaje, timestamp
                })
            });
            
            if (!response.ok) throw new Error('Error al enviar datos');
            
            formMessage.textContent = '✓ Datos enviados correctamente';
            formMessage.className = 'message success';
            
            document.getElementById('dataForm').reset();
            
            // Recargar datos después de 1 segundo
            setTimeout(() => loadData(), 1000);
            
        } catch (error) {
            formMessage.textContent = '✗ Error al enviar datos';
            formMessage.className = 'message error';
            saveOfflineData({ nombre, email, mensaje, timestamp });
        }
    } else {
        // Guardar offline
        saveOfflineData({ nombre, email, mensaje, timestamp });
        formMessage.textContent = '📱 Guardado localmente. Se sincronizará cuando haya conexión.';
        formMessage.className = 'message success';
        document.getElementById('dataForm').reset();
    }
});

// Guardar datos para sincronizar offline
function saveOfflineData(data) {
    const offlineQueue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
    offlineQueue.push(data);
    localStorage.setItem('offlineQueue', JSON.stringify(offlineQueue));
}

// Sincronizar datos offline cuando vuelve la conexión
async function syncData() {
    const offlineQueue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
    
    if (offlineQueue.length === 0) return;
    
    try {
        for (const data of offlineQueue) {
            await fetch(`${CONFIG.BACKEND_URL}/api/sheets/append`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
        }
        
        localStorage.removeItem('offlineQueue');
        loadData();
        console.log('✓ Datos sincronizados');
        
    } catch (error) {
        console.error('Error al sincronizar:', error);
    }
}

// Event listeners
document.getElementById('refreshBtn').addEventListener('click', loadData);

// Cargar datos al iniciar
updateConnectionStatus();
loadData();
