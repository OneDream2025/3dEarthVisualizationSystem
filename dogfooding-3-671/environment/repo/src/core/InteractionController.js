import { EventEmitter } from '../core/EventEmitter.js';

export class InteractionController extends EventEmitter {
    constructor(canvas, camera) {
        super();
        this.canvas = canvas;
        this.camera = camera;
        
        this.isDragging = false;
        this.lastMouseX = 0;
        this.lastMouseY = 0;
        
        this.rotationSpeed = 0.005;
        this.zoomSpeed = 0.001;
        
        this.hoveredMarker = null;
        this.selectedMarker = null;
        
        this.markerSystem = null;
        this.earth = null;
        
        this.init();
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.onMouseUp.bind(this));
        this.canvas.addEventListener('mouseleave', this.onMouseLeave.bind(this));
        this.canvas.addEventListener('wheel', this.onWheel.bind(this));
        this.canvas.addEventListener('dblclick', this.onDoubleClick.bind(this));
        
        this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this));
        this.canvas.addEventListener('touchmove', this.onTouchMove.bind(this));
        this.canvas.addEventListener('touchend', this.onTouchEnd.bind(this));
        
        this.canvas.addEventListener('click', this.onClick.bind(this));
    }

    setMarkerSystem(markerSystem) {
        this.markerSystem = markerSystem;
    }

    setEarth(earth) {
        this.earth = earth;
    }

    onMouseDown(event) {
        this.isDragging = true;
        this.lastMouseX = event.clientX;
        this.lastMouseY = event.clientY;
        
        this.canvas.style.cursor = 'grabbing';
    }

    onMouseMove(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
        const y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
        
        if (this.isDragging) {
            const deltaX = (event.clientX - this.lastMouseX) * this.rotationSpeed;
            const deltaY = (event.clientY - this.lastMouseY) * this.rotationSpeed;
            
            this.camera.rotate(-deltaX, -deltaY);
            
            this.lastMouseX = event.clientX;
            this.lastMouseY = event.clientY;
        } else {
            this.checkMarkerHover(x, y, event.clientX, event.clientY);
        }
    }

    onMouseUp(event) {
        this.isDragging = false;
        this.canvas.style.cursor = 'grab';
    }

    onMouseLeave(event) {
        this.isDragging = false;
        this.canvas.style.cursor = 'default';
        
        if (this.hoveredMarker) {
            this.emit('markerLeave', this.hoveredMarker);
            this.hoveredMarker = null;
        }
    }

    onWheel(event) {
        event.preventDefault();
        
        const delta = event.deltaY * this.zoomSpeed;
        this.camera.zoom(delta);
    }

    onDoubleClick(event) {
        this.camera.reset(800);
    }

    onTouchStart(event) {
        if (event.touches.length === 1) {
            this.isDragging = true;
            this.lastMouseX = event.touches[0].clientX;
            this.lastMouseY = event.touches[0].clientY;
        }
    }

    onTouchMove(event) {
        event.preventDefault();
        
        if (event.touches.length === 1 && this.isDragging) {
            const deltaX = (event.touches[0].clientX - this.lastMouseX) * this.rotationSpeed;
            const deltaY = (event.touches[0].clientY - this.lastMouseY) * this.rotationSpeed;
            
            this.camera.rotate(-deltaX, -deltaY);
            
            this.lastMouseX = event.touches[0].clientX;
            this.lastMouseY = event.touches[0].clientY;
        } else if (event.touches.length === 2) {
            const dx = event.touches[0].clientX - event.touches[1].clientX;
            const dy = event.touches[0].clientY - event.touches[1].clientY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (this.lastPinchDistance) {
                const delta = (this.lastPinchDistance - distance) * 0.01;
                this.camera.zoom(delta);
            }
            
            this.lastPinchDistance = distance;
        }
    }

    onTouchEnd(event) {
        this.isDragging = false;
        this.lastPinchDistance = null;
    }

    onClick(event) {
        const rect = this.canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
        const y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
        
        if (this.markerSystem) {
            const marker = this.markerSystem.getMarkerAtPosition(
                x, y,
                this.canvas.width, this.canvas.height,
                this.camera.getViewMatrix(),
                this.camera.getProjectionMatrix()
            );
            
            if (marker) {
                this.selectedMarker = marker;
                this.emit('markerClick', marker);
            }
        }
    }

    checkMarkerHover(x, y, screenX, screenY) {
        if (!this.markerSystem) return;
        
        const marker = this.markerSystem.getMarkerAtPosition(
            x, y,
            this.canvas.width, this.canvas.height,
            this.camera.getViewMatrix(),
            this.camera.getProjectionMatrix()
        );
        
        if (marker !== this.hoveredMarker) {
            if (this.hoveredMarker) {
                this.emit('markerLeave', this.hoveredMarker);
            }
            
            this.hoveredMarker = marker;
            
            if (marker) {
                this.emit('markerHover', { marker, x: screenX, y: screenY });
            }
        }
    }

    flyTo(lat, lon, duration) {
        this.camera.flyTo(lat, lon, duration);
    }

    destroy() {
        this.canvas.removeEventListener('mousedown', this.onMouseDown);
        this.canvas.removeEventListener('mousemove', this.onMouseMove);
        this.canvas.removeEventListener('mouseup', this.onMouseUp);
        this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
        this.canvas.removeEventListener('wheel', this.onWheel);
        this.canvas.removeEventListener('dblclick', this.onDoubleClick);
        this.canvas.removeEventListener('touchstart', this.onTouchStart);
        this.canvas.removeEventListener('touchmove', this.onTouchMove);
        this.canvas.removeEventListener('touchend', this.onTouchEnd);
        this.canvas.removeEventListener('click', this.onClick);
    }
}
