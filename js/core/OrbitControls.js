import { EventEmitter } from '../utils/EventEmitter.js';
import { Matrix4 } from '../utils/Matrix4.js';

export class OrbitControls extends EventEmitter {
    constructor(renderer, options = {}) {
        super();
        
        this.renderer = renderer;
        this.canvas = renderer.canvas;
        
        this.target = options.target || [0, 0, 0];
        this.distance = options.distance || 5;
        this.minDistance = options.minDistance || 2;
        this.maxDistance = options.maxDistance || 15;
        this.rotateSpeed = options.rotateSpeed || 0.005;
        this.zoomSpeed = options.zoomSpeed || 0.002;
        
        this.theta = options.theta || 0;
        this.phi = options.phi || Math.PI / 3;
        
        this.isDragging = false;
        this.lastX = 0;
        this.lastY = 0;
        
        this.animating = false;
        this.animationProgress = 0;
        this.startState = {};
        this.endState = {};
        
        this.setupEventListeners();
        this.updateCamera();
    }

    setupEventListeners() {
        const canvas = this.canvas;
        
        canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        canvas.addEventListener('mouseup', () => this.onMouseUp());
        canvas.addEventListener('mouseleave', () => this.onMouseUp());
        canvas.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
        canvas.addEventListener('dblclick', () => this.reset());
        
        canvas.addEventListener('touchstart', (e) => this.onTouchStart(e));
        canvas.addEventListener('touchmove', (e) => this.onTouchMove(e));
        canvas.addEventListener('touchend', () => this.onTouchEnd());
    }

    onMouseDown(e) {
        this.isDragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.emit('dragStart');
    }

    onMouseMove(e) {
        if (!this.isDragging) return;
        
        const deltaX = e.clientX - this.lastX;
        const deltaY = e.clientY - this.lastY;
        
        this.theta -= deltaX * this.rotateSpeed;
        this.phi -= deltaY * this.rotateSpeed;
        
        this.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.phi));
        
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        
        this.updateCamera();
        this.emit('change');
    }

    onMouseUp() {
        this.isDragging = false;
        this.emit('dragEnd');
    }

    onWheel(e) {
        e.preventDefault();
        this.distance += e.deltaY * this.zoomSpeed * this.distance;
        this.distance = Math.max(this.minDistance, Math.min(this.maxDistance, this.distance));
        this.updateCamera();
        this.emit('change');
    }

    onTouchStart(e) {
        if (e.touches.length === 1) {
            this.isDragging = true;
            this.lastX = e.touches[0].clientX;
            this.lastY = e.touches[0].clientY;
        }
    }

    onTouchMove(e) {
        if (!this.isDragging || e.touches.length !== 1) return;
        
        const deltaX = e.touches[0].clientX - this.lastX;
        const deltaY = e.touches[0].clientY - this.lastY;
        
        this.theta -= deltaX * this.rotateSpeed;
        this.phi -= deltaY * this.rotateSpeed;
        this.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.phi));
        
        this.lastX = e.touches[0].clientX;
        this.lastY = e.touches[0].clientY;
        
        this.updateCamera();
        this.emit('change');
    }

    onTouchEnd() {
        this.isDragging = false;
    }

    updateCamera() {
        const x = this.distance * Math.sin(this.phi) * Math.sin(this.theta);
        const y = this.distance * Math.cos(this.phi);
        const z = this.distance * Math.sin(this.phi) * Math.cos(this.theta);
        
        this.renderer.setView([x, y, z], this.target);
        this.emit('change');
    }

    flyTo(theta, phi, distance, duration = 1000) {
        this.startState = {
            theta: this.theta,
            phi: this.phi,
            distance: this.distance
        };
        
        this.endState = { theta, phi, distance };
        this.animationProgress = 0;
        this.animationDuration = duration;
        this.animating = true;
    }

    reset(duration = 500) {
        this.flyTo(0, Math.PI / 3, 5, duration);
    }

    update(deltaTime) {
        if (!this.animating) return;
        
        this.animationProgress += deltaTime * 1000;
        const t = Math.min(this.animationProgress / this.animationDuration, 1);
        
        const easeT = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        
        this.theta = this.startState.theta + (this.endState.theta - this.startState.theta) * easeT;
        this.phi = this.startState.phi + (this.endState.phi - this.startState.phi) * easeT;
        this.distance = this.startState.distance + (this.endState.distance - this.startState.distance) * easeT;
        
        this.updateCamera();
        
        if (t >= 1) {
            this.animating = false;
            this.emit('animationEnd');
        }
    }

    getSphericalFromCoords(lat, lon) {
        const phi = (90 - lat) * Math.PI / 180;
        const theta = lon * Math.PI / 180;
        return { theta, phi };
    }

    lookAt(lat, lon, duration = 1000) {
        const { theta, phi } = this.getSphericalFromCoords(lat, lon);
        this.flyTo(theta, phi, 3, duration);
    }
}
