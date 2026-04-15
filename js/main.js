import { Renderer } from './core/Renderer.js';
import { OrbitControls } from './core/OrbitControls.js';
import { Earth } from './objects/Earth.js';
import { MarkerSystem } from './objects/MarkerSystem.js';

class EarthVisualization {
    constructor() {
        console.log('Starting Earth Visualization...');
        
        this.canvas = document.getElementById('glCanvas');
        this.renderer = new Renderer(this.canvas);
        
        console.log('Renderer created');
        
        this.controls = new OrbitControls(this.renderer);
        this.earth = new Earth({
            radius: 1.0,
            segments: 48,
            rotationSpeed: 0.2
        });
        this.markerSystem = new MarkerSystem(this.earth);
        
        this.init();
    }

    init() {
        console.log('Initializing objects...');
        
        this.renderer.addObject(this.earth);
        this.renderer.addObject(this.markerSystem);
        
        this.renderer.on('render', ({ deltaTime, time }) => {
            this.controls.update(deltaTime);
            
            if (time < 100) {
                const x = this.controls.distance * Math.sin(this.controls.phi) * Math.sin(this.controls.theta);
                const y = this.controls.distance * Math.cos(this.controls.phi);
                const z = this.controls.distance * Math.sin(this.controls.phi) * Math.cos(this.controls.theta);
                console.log('Camera position:', x, y, z);
                console.log('View matrix:', this.renderer.viewMatrix.elements);
            }
        });
        
        this.setupUI();
        this.addSampleData();
        
        console.log('Starting render loop...');
        this.renderer.start();
        
        console.log('System ready!');
    }

    setupUI() {
        const rotationSpeed = document.getElementById('rotationSpeed');
        const rotationValue = document.getElementById('rotationValue');
        const atmosphereToggle = document.getElementById('atmosphereToggle');
        const autoRotate = document.getElementById('autoRotate');

        rotationSpeed.addEventListener('input', (e) => {
            const value = parseFloat(e.target.value);
            rotationValue.textContent = value.toFixed(1);
            this.earth.rotationSpeed = value;
        });

        atmosphereToggle.addEventListener('change', (e) => {
            this.earth.showAtmosphere = e.target.checked;
        });

        autoRotate.addEventListener('change', (e) => {
            this.earth.autoRotate = e.target.checked;
        });
    }

    getCities() {
        return [
            { name: 'Beijing', country: 'China', lat: 39.9, lon: 116.4 },
            { name: 'New York', country: 'USA', lat: 40.7, lon: -74.0 },
            { name: 'London', country: 'UK', lat: 51.5, lon: -0.1 },
            { name: 'Paris', country: 'France', lat: 48.9, lon: 2.3 },
            { name: 'Tokyo', country: 'Japan', lat: 35.7, lon: 139.7 },
            { name: 'Sydney', country: 'Australia', lat: -33.9, lon: 151.2 }
        ];
    }

    addSampleData() {
        const cities = this.getCities();
        const colors = [
            [1, 0.3, 0.3, 1],
            [0.3, 1, 0.5, 1],
            [0.3, 0.6, 1, 1],
            [1, 0.8, 0.3, 1],
            [1, 0.4, 0.8, 1],
            [0.4, 1, 1, 1]
        ];
        
        cities.forEach((city, index) => {
            this.markerSystem.addMarker({
                id: index,
                lat: city.lat,
                lon: city.lon,
                name: city.name,
                country: city.country,
                value: Math.floor(Math.random() * 10000),
                color: colors[index % colors.length]
            });
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    console.log('DOM loaded, starting application...');
    new EarthVisualization();
});
