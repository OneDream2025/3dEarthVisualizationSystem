import { WebGLRenderer } from './core/WebGLRenderer.js';
import { Camera } from './core/Camera.js';
import { Earth } from './objects/Earth.js';
import { MarkerSystem } from './objects/MarkerSystem.js';
import { FlyLineSystem } from './objects/FlyLineSystem.js';
import { HeatmapSystem } from './objects/HeatmapSystem.js';
import { InteractionController } from './core/InteractionController.js';
import { UIPanel } from './ui/UIPanel.js';

class EarthVisualizationApp {
    constructor() {
        this.canvas = document.getElementById('earth-canvas');
        this.renderer = null;
        this.camera = null;
        this.earth = null;
        this.markerSystem = null;
        this.flyLineSystem = null;
        this.heatmapSystem = null;
        this.interactionController = null;
        this.uiPanel = null;
        
        this.lastTime = 0;
        this.time = 0;
        this.isRunning = false;
        
        this.init();
    }

    async init() {
        try {
            this.renderer = new WebGLRenderer(this.canvas);
            this.camera = new Camera({
                distance: 3,
                rotationX: 0.3,
                fov: 45
            });
            this.camera.setAspect(this.renderer.getAspect());
            
            this.earth = new Earth(this.renderer.gl);
            this.markerSystem = new MarkerSystem(this.renderer.gl);
            this.flyLineSystem = new FlyLineSystem(this.renderer.gl);
            this.heatmapSystem = new HeatmapSystem(this.renderer.gl);
            
            this.interactionController = new InteractionController(this.canvas, this.camera);
            this.interactionController.setMarkerSystem(this.markerSystem);
            this.interactionController.setEarth(this.earth);
            
            this.uiPanel = new UIPanel();
            
            this.setupEventListeners();
            
            await this.loadTextures();
            
            this.addSampleData();
            
            this.uiPanel.hideLoading();
            
            this.start();
            
        } catch (error) {
            console.error('Initialization failed:', error);
            this.showError('初始化失败: ' + error.message);
        }
    }

    async loadTextures() {
        const earthTextureUrl = 'https://unpkg.com/three-globe@2.31.0/example/img/earth-blue-marble.jpg';
        const nightTextureUrl = 'https://unpkg.com/three-globe@2.31.0/example/img/earth-night.jpg';
        
        try {
            await this.earth.loadTextures(earthTextureUrl, nightTextureUrl);
        } catch (error) {
            console.warn('Using fallback textures');
        }
    }

    setupEventListeners() {
        window.addEventListener('resize', () => {
            this.renderer.resize();
            this.camera.setAspect(this.renderer.getAspect());
        });
        
        this.uiPanel.on('rotationSpeedChange', (speed) => {
            this.earth.setRotationSpeed(speed);
        });
        
        this.uiPanel.on('cloudsToggle', (enabled) => {
            this.earth.setCloudsVisible(enabled);
        });
        
        this.uiPanel.on('atmosphereToggle', (enabled) => {
            this.earth.setAtmosphereVisible(enabled);
        });
        
        this.uiPanel.on('autoRotateToggle', (enabled) => {
            this.earth.setAutoRotate(enabled);
        });
        
        this.uiPanel.on('citySelected', ({ lat, lon, name }) => {
            this.interactionController.flyTo(lat, lon, 1500);
        });
        
        this.interactionController.on('markerHover', ({ marker, x, y }) => {
            this.uiPanel.showTooltip(marker.name || `标记点 (${marker.lat.toFixed(2)}, ${marker.lon.toFixed(2)})`, x, y);
        });
        
        this.interactionController.on('markerLeave', () => {
            this.uiPanel.hideTooltip();
        });
        
        this.interactionController.on('markerClick', (marker) => {
            this.uiPanel.showMarkerInfo(marker);
        });
        
        this.uiPanel.on('categoryFilterChange', (categories) => {
            const keyword = this.uiPanel.getFilterSearchValue();
            this.markerSystem.setFilter(categories, keyword);
        });
        
        this.uiPanel.on('filterSearchChange', (keyword) => {
            const categories = this.uiPanel.selectedCategories;
            this.markerSystem.setFilter(categories, keyword);
        });
        
        this.uiPanel.on('showAllMarkers', () => {
            this.markerSystem.showAll();
            this.uiPanel.selectAllCategories();
        });
        
        this.uiPanel.on('hideAllMarkers', () => {
            this.markerSystem.hideAll();
            this.uiPanel.deselectAllCategories();
        });
        
        this.markerSystem.on('filterChanged', ({ total, visible }) => {
            this.uiPanel.updateFilterStats(visible, total);
        });
    }

    addSampleData() {
        const cities = [
            { name: '北京', lat: 39.9042, lon: 116.4074, color: [1, 0.3, 0.3, 1], category: '亚洲' },
            { name: '上海', lat: 31.2304, lon: 121.4737, color: [1, 0.5, 0.3, 1], category: '亚洲' },
            { name: '广州', lat: 23.1291, lon: 113.2644, color: [1, 0.7, 0.3, 1], category: '亚洲' },
            { name: '纽约', lat: 40.7128, lon: -74.0060, color: [0.3, 0.7, 1, 1], category: '美洲' },
            { name: '伦敦', lat: 51.5074, lon: -0.1278, color: [0.3, 1, 0.5, 1], category: '欧洲' },
            { name: '东京', lat: 35.6762, lon: 139.6503, color: [1, 0.3, 0.7, 1], category: '亚洲' },
            { name: '悉尼', lat: -33.8688, lon: 151.2093, color: [0.7, 0.3, 1, 1], category: '大洋洲' },
            { name: '迪拜', lat: 25.2048, lon: 55.2708, color: [1, 0.8, 0.3, 1], category: '中东' },
            { name: '新加坡', lat: 1.3521, lon: 103.8198, color: [0.3, 1, 0.8, 1], category: '亚洲' },
            { name: '巴黎', lat: 48.8566, lon: 2.3522, color: [0.8, 0.3, 0.3, 1], category: '欧洲' },
            { name: '莫斯科', lat: 55.7558, lon: 37.6173, color: [0.5, 0.5, 1, 1], category: '欧洲' },
            { name: '洛杉矶', lat: 34.0522, lon: -118.2437, color: [0.4, 0.8, 0.4, 1], category: '美洲' },
            { name: '多伦多', lat: 43.6532, lon: -79.3832, color: [0.6, 0.6, 1, 1], category: '美洲' },
            { name: '柏林', lat: 52.5200, lon: 13.4050, color: [1, 0.9, 0.3, 1], category: '欧洲' },
            { name: '首尔', lat: 37.5665, lon: 126.9780, color: [0.3, 0.9, 0.9, 1], category: '亚洲' }
        ];
        
        cities.forEach(city => {
            this.markerSystem.addMarker({
                name: city.name,
                lat: city.lat,
                lon: city.lon,
                color: city.color,
                size: 12,
                category: city.category,
                description: `${city.name}是一个重要的国际城市`
            });
        });
        
        this.flyLineSystem.addFlyLine({
            startLat: 39.9042, startLon: 116.4074,
            endLat: 40.7128, endLon: -74.0060,
            color: [0.3, 0.8, 1.0],
            speed: 0.4
        });
        
        this.flyLineSystem.addFlyLine({
            startLat: 31.2304, startLon: 121.4737,
            endLat: 51.5074, endLon: -0.1278,
            color: [1.0, 0.5, 0.3],
            speed: 0.35
        });
        
        this.flyLineSystem.addFlyLine({
            startLat: 35.6762, startLon: 139.6503,
            endLat: -33.8688, endLon: 151.2093,
            color: [0.5, 1.0, 0.5],
            speed: 0.45
        });
        
        this.flyLineSystem.addFlyLine({
            startLat: 25.2048, startLon: 55.2708,
            endLat: 1.3521, endLon: 103.8198,
            color: [1.0, 0.8, 0.3],
            speed: 0.5
        });
        
        this.flyLineSystem.addFlyLine({
            startLat: 48.8566, startLon: 2.3522,
            endLat: 39.9042, endLon: 116.4074,
            color: [0.8, 0.3, 1.0],
            speed: 0.38
        });
        
        const heatmapPoints = [
            { lat: 39.9042, lon: 116.4074, intensity: 0.9 },
            { lat: 31.2304, lon: 121.4737, intensity: 0.85 },
            { lat: 35.6762, lon: 139.6503, intensity: 0.8 },
            { lat: 40.7128, lon: -74.0060, intensity: 0.95 },
            { lat: 51.5074, lon: -0.1278, intensity: 0.88 },
            { lat: 48.8566, lon: 2.3522, intensity: 0.75 },
            { lat: -33.8688, lon: 151.2093, intensity: 0.7 },
            { lat: 1.3521, lon: 103.8198, intensity: 0.82 },
            { lat: 25.2048, lon: 55.2708, intensity: 0.78 },
            { lat: 55.7558, lon: 37.6173, intensity: 0.72 }
        ];
        
        this.heatmapSystem.setData(heatmapPoints);
        
        const categories = this.markerSystem.getCategories();
        this.uiPanel.initCategories(categories);
        
        const stats = this.markerSystem.getFilterStats();
        this.uiPanel.updateFilterStats(stats.visible, stats.total);
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.lastTime = performance.now();
        this.animate();
    }

    stop() {
        this.isRunning = false;
    }

    animate() {
        if (!this.isRunning) return;
        
        requestAnimationFrame(() => this.animate());
        
        const currentTime = performance.now();
        const deltaTime = currentTime - this.lastTime;
        this.lastTime = currentTime;
        this.time += deltaTime * 0.001;
        
        this.update(deltaTime);
        this.render();
    }

    update(deltaTime) {
        this.camera.update();
        this.earth.update(deltaTime);
        this.markerSystem.update(deltaTime * 0.001);
    }

    render() {
        this.renderer.clear();
        
        const viewMatrix = this.camera.getViewMatrix();
        const projectionMatrix = this.camera.getProjectionMatrix();
        const cameraPosition = this.camera.getPosition();
        
        this.earth.render(viewMatrix, projectionMatrix, cameraPosition, this.time);
        
        this.heatmapSystem.render(
            new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
            viewMatrix,
            projectionMatrix
        );
        
        this.flyLineSystem.render(viewMatrix, projectionMatrix, this.time);
        
        this.markerSystem.render(viewMatrix, projectionMatrix, cameraPosition);
    }

    showError(message) {
        const loading = document.getElementById('loading');
        loading.innerHTML = `
            <div style="color: #ff4444; text-align: center;">
                <p style="font-size: 18px; margin-bottom: 10px;">错误</p>
                <p style="font-size: 14px;">${message}</p>
            </div>
        `;
    }

    destroy() {
        this.stop();
        
        this.earth.destroy();
        this.markerSystem.destroy();
        this.flyLineSystem.destroy();
        this.heatmapSystem.destroy();
        this.interactionController.destroy();
        this.renderer.destroy();
    }
}

const app = new EarthVisualizationApp();

export default app;
