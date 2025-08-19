document.addEventListener('DOMContentLoaded', () => {
    const API_URL = 'https://api-mural.onrender.com';
    const loginScreen = document.getElementById('login-screen');
    const mapScreen = document.getElementById('map-screen');
    const loginBtn = document.getElementById('login-btn');
    const mapElement = document.getElementById('map');
    const locationStatus = document.getElementById('locationStatus');
    const refreshBtn = document.getElementById('refreshBtn');
    const photosContainer = document.getElementById('photosContainer');
    const statusModal = document.getElementById('status-modal');
    const statusMessage = document.getElementById('status-message');
    const fullscreenBtn = document.getElementById('fullscreen-btn');
    const locateBtn = document.getElementById('locate-btn');
    const zoomInBtn = document.getElementById('zoom-in-btn');
    const zoomOutBtn = document.getElementById('zoom-out-btn');

    let map;
    let userLocation = null;
    let markers = [];
    let userMarker = null;
    let isFullscreen = false;

    loginBtn.addEventListener('click', handleLogin);
    
    document.getElementById('password').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            handleLogin();
        }
    });

    function handleLogin() {
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (username && password) {
            loginScreen.classList.add('hidden');
            mapScreen.classList.remove('hidden');
            initializeMap();
        } else {
            showStatusModal('Por favor, preencha todos os campos.', 'error');
        }
    }

    async function initializeMap() {
        try {
            userLocation = await getUserLocation();
            locationStatus.textContent = `Localização: ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`;
            initMap([userLocation.lat, userLocation.lng]);
            await fetchPhotos();
        } catch (error) {
            console.error("Erro na inicialização:", error);
            if (error.message.includes('localização')) {
                locationStatus.textContent = 'Não foi possível obter sua localização.';
                initMap([-23.5505, -46.6333]);
                await fetchPhotos();
            }
        }
    }

    function getUserLocation() {
        return new Promise((resolve, reject) => {
            if (!('geolocation' in navigator)) {
                return reject(new Error('Geolocalização não suportada.'));
            }

            navigator.geolocation.getCurrentPosition(
                position => {
                    resolve({
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    });
                },
                error => {
                    console.error("Erro ao obter localização: ", error);
                    reject(new Error('Permissão de localização negada.'));
                },
                { timeout: 10000, enableHighAccuracy: true }
            );
        });
    }

    function initMap(coords) {
        map = L.map(mapElement).setView(coords, 15);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }).addTo(map);

        userMarker = L.marker(coords)
            .addTo(map)
            .bindPopup('Sua localização atual')
            .openPopup();

        L.circle(coords, {
            color: '#667eea',
            fillColor: '#667eea',
            fillOpacity: 0.2,
            radius: 100
        }).addTo(map);
    }

    async function fetchPhotos() {
        try {
            locationStatus.textContent = 'Carregando fotos...';
            refreshBtn.disabled = true;

            const response = await fetch(`${API_URL}/photos`);
            if (!response.ok) {
                throw new Error('Falha ao buscar fotos');
            }

            const photos = await response.json();
            clearMarkers();
            photos.forEach(photo => {
                addPhotoToMap(photo);
            });
            displayPhotos(photos);

            locationStatus.textContent = `Localização: ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)} | ${photos.length} fotos carregadas`;
        } catch (error) {
            console.error('Erro ao carregar fotos:', error);
            showStatusModal('Não foi possível carregar as fotos.', 'error');
            locationStatus.textContent = `Localização: ${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)} | Erro ao carregar fotos`;
        } finally {
            refreshBtn.disabled = false;
        }
    }

    function addPhotoToMap(photo) {
        const markerElement = document.createElement('div');
        markerElement.className = 'photo-marker';
        
        const img = document.createElement('img');
        img.src = photo.image_url;
        img.alt = 'Foto do local';
        img.className = 'photo-thumbnail';
        img.style.cursor = 'pointer';
        
        img.onload = function() {
            this.classList.add('loaded');
        };
        
        img.title = `Postado em: ${new Date(photo.created_at).toLocaleString('pt-BR')}`;
        
        markerElement.appendChild(img);

        const photoIcon = L.divIcon({
            className: 'custom-photo-marker',
            html: markerElement.innerHTML,
            iconSize: [50, 50],
            iconAnchor: [25, 25],
            popupAnchor: [0, -25]
        });

        const marker = L.marker([photo.latitude, photo.longitude], { 
            icon: photoIcon 
        }).addTo(map);

        const popupContent = `
            <div style="text-align: center; max-width: 250px;">
                <img src="${photo.image_url}" alt="Foto do local" 
                     style="width: 100%; height: auto; border-radius: 12px; margin-bottom: 10px;">
                <p style="margin: 5px 0; font-weight: 500; color: #333;">
                    Postado em: ${new Date(photo.created_at).toLocaleString('pt-BR')}
                </p>
                <p style="margin: 0; color: #666; font-size: 12px;">
                    Coordenadas: ${photo.latitude.toFixed(4)}, ${photo.longitude.toFixed(4)}
                </p>
            </div>
        `;

        marker.bindPopup(popupContent, {
            maxWidth: 300,
            className: 'custom-photo-popup'
        });

        marker.on('mouseover', function() {
            this.openPopup();
        });

        marker.on('mouseout', function() {
            setTimeout(() => {
                if (!this.getPopup().isOpen()) return;
                this.closePopup();
            }, 500);
        });

        markers.push(marker);
    }

    function displayPhotos(photos) {
        const sortedPhotos = photos.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        photosContainer.innerHTML = '';
        sortedPhotos.forEach(photo => {
            displayPhotoInGallery(photo);
        });

        if (sortedPhotos.length === 0) {
            photosContainer.innerHTML = `
                <div class="no-photos">
                    <i class="fas fa-camera" style="font-size: 48px; margin-bottom: 20px; opacity: 0.5;"></i>
                    <p>Nenhuma foto encontrada. Seja o primeiro a postar!</p>
                </div>
            `;
        }
    }

    function displayPhotoInGallery(photo) {
        const photoCard = document.createElement('div');
        photoCard.className = 'photo-card';
        photoCard.innerHTML = `
            <img src="${photo.image_url}" alt="Foto postada" class="photo-img">
            <div class="photo-info">
                <p><strong>Localização:</strong></p>
                <p>Lat: ${photo.latitude.toFixed(4)}</p>
                <p>Lng: ${photo.longitude.toFixed(4)}</p>
                <p class="photo-date">${new Date(photo.created_at).toLocaleString('pt-BR')}</p>
            </div>
        `;
        
        photoCard.addEventListener('click', () => {
            map.setView([photo.latitude, photo.longitude], 16);
            markers.forEach(marker => {
                const markerPos = marker.getLatLng();
                if (markerPos.lat === photo.latitude && markerPos.lng === photo.longitude) {
                    setTimeout(() => marker.openPopup(), 300);
                }
            });
        });
        
        photosContainer.appendChild(photoCard);
    }

    function clearMarkers() {
        markers.forEach(marker => {
            map.removeLayer(marker);
            marker.off('mouseover');
            marker.off('mouseout');
        });
        markers = [];
    }

    function showStatusModal(message, type) {
        statusMessage.textContent = message;
        statusModal.className = `modal ${type}`;
        statusModal.classList.remove('hidden');
        
        setTimeout(() => {
            statusModal.classList.add('hidden');
        }, 3000);
    }

    function toggleFullscreen() {
        isFullscreen = !isFullscreen;
        
        if (isFullscreen) {
            document.body.classList.add('fullscreen-mode');
            fullscreenBtn.innerHTML = '<i class="fas fa-compress"></i>';
            fullscreenBtn.title = 'Sair da tela cheia';
        } else {
            document.body.classList.remove('fullscreen-mode');
            fullscreenBtn.innerHTML = '<i class="fas fa-expand"></i>';
            fullscreenBtn.title = 'Tela cheia';
        }
        
        setTimeout(() => {
            map.invalidateSize();
        }, 300);
    }

    function centerOnUser() {
        if (userLocation) {
            map.setView([userLocation.lat, userLocation.lng], 15);
        }
    }

    function zoomIn() {
        map.zoomIn();
    }

    function zoomOut() {
        map.zoomOut();
    }

    refreshBtn.addEventListener('click', () => {
        refreshBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Atualizando...';
        fetchPhotos().then(() => {
            refreshBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Atualizar Mapa';
            showStatusModal('Mapa atualizado com sucesso!', 'success');
        });
    });

    fullscreenBtn.addEventListener('click', toggleFullscreen);
    locateBtn.addEventListener('click', centerOnUser);
    zoomInBtn.addEventListener('click', zoomIn);
    zoomOutBtn.addEventListener('click', zoomOut);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isFullscreen) {
            toggleFullscreen();
        }
    });
});