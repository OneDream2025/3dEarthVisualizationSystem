import { EventEmitter } from '../core/EventEmitter.js';
import { 
    clamp, 
    lerp, 
    easeInOutCubic,
    latLonToVector3,
    mat4Perspective,
    mat4LookAt,
    mat4Identity
} from '../utils/MathUtils.js';

export class Camera extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.position = { x: 0, y: 0, z: 3 };
        this.target = { x: 0, y: 0, z: 0 };
        this.up = { x: 0, y: 1, z: 0 };
        
        this.distance = options.distance || 3;
        this.minDistance = options.minDistance || 1.5;
        this.maxDistance = options.maxDistance || 10;
        
        this.rotationX = options.rotationX || 0;
        this.rotationY = options.rotationY || 0;
        
        this.minRotationX = -Math.PI / 2 + 0.1;
        this.maxRotationX = Math.PI / 2 - 0.1;
        
        this.fov = options.fov || 45;
        this.near = options.near || 0.1;
        this.far = options.far || 100;
        
        this.projectionMatrix = null;
        this.viewMatrix = null;
        
        this.isAnimating = false;
        this.animationProgress = 0;
        this.animationStart = null;
        this.animationEnd = null;
        this.animationCallback = null;
        
        this.updateMatrices();
    }

    updateMatrices() {
        this.position.x = this.distance * Math.sin(this.rotationY) * Math.cos(this.rotationX);
        this.position.y = this.distance * Math.sin(this.rotationX);
        this.position.z = this.distance * Math.cos(this.rotationY) * Math.cos(this.rotationX);
        
        this.viewMatrix = mat4LookAt(this.position, this.target, this.up);
    }

    setAspect(aspect) {
        this.projectionMatrix = mat4Perspective(
            this.fov * Math.PI / 180,
            aspect,
            this.near,
            this.far
        );
    }

    rotate(deltaX, deltaY) {
        if (this.isAnimating) return;
        
        this.rotationY += deltaX;
        this.rotationX = clamp(
            this.rotationX + deltaY,
            this.minRotationX,
            this.maxRotationX
        );
        
        this.updateMatrices();
        this.emit('change');
    }

    zoom(delta) {
        if (this.isAnimating) return;
        
        this.distance = clamp(
            this.distance * (1 + delta),
            this.minDistance,
            this.maxDistance
        );
        
        this.updateMatrices();
        this.emit('change');
    }

    flyTo(lat, lon, duration = 1000, callback = null) {
        const target = latLonToVector3(lat, lon, this.distance);
        
        this.animationStart = {
            position: { ...this.position },
            rotationX: this.rotationX,
            rotationY: this.rotationY,
            distance: this.distance
        };
        
        this.animationEnd = {
            position: target,
            rotationX: lat * Math.PI / 180,
            rotationY: -lon * Math.PI / 180,
            distance: this.distance
        };
        
        this.animationDuration = duration;
        this.animationCallback = callback;
        this.isAnimating = true;
        this.animationProgress = 0;
        this.animationStartTime = performance.now();
        
        this.emit('flyStart', { lat, lon });
    }

    updateAnimation() {
        if (!this.isAnimating) return;
        
        const elapsed = performance.now() - this.animationStartTime;
        this.animationProgress = Math.min(elapsed / this.animationDuration, 1);
        
        const t = easeInOutCubic(this.animationProgress);
        
        this.position.x = lerp(this.animationStart.position.x, this.animationEnd.position.x, t);
        this.position.y = lerp(this.animationStart.position.y, this.animationEnd.position.y, t);
        this.position.z = lerp(this.animationStart.position.z, this.animationEnd.position.z, t);
        
        this.rotationX = lerp(this.animationStart.rotationX, this.animationEnd.rotationX, t);
        this.rotationY = lerp(this.animationStart.rotationY, this.animationEnd.rotationY, t);
        this.distance = lerp(this.animationStart.distance, this.animationEnd.distance, t);
        
        this.updateMatrices();
        
        if (this.animationProgress >= 1) {
            this.isAnimating = false;
            if (this.animationCallback) {
                this.animationCallback();
            }
            this.emit('flyEnd');
        }
    }

    reset(duration = 1000) {
        this.flyTo(0, 0, duration);
    }

    getPosition() {
        return { ...this.position };
    }

    getRight() {
        const forward = {
            x: this.target.x - this.position.x,
            y: this.target.y - this.position.y,
            z: this.target.z - this.position.z
        };
        
        const len = Math.sqrt(forward.x * forward.x + forward.y * forward.y + forward.z * forward.z);
        forward.x /= len;
        forward.y /= len;
        forward.z /= len;
        
        const right = {
            x: this.up.y * forward.z - this.up.z * forward.y,
            y: this.up.z * forward.x - this.up.x * forward.z,
            z: this.up.x * forward.y - this.up.y * forward.x
        };
        
        const rightLen = Math.sqrt(right.x * right.x + right.y * right.y + right.z * right.z);
        return {
            x: right.x / rightLen,
            y: right.y / rightLen,
            z: right.z / rightLen
        };
    }

    getUp() {
        return { ...this.up };
    }

    getProjectionMatrix() {
        return this.projectionMatrix;
    }

    getViewMatrix() {
        return this.viewMatrix;
    }

    update() {
        this.updateAnimation();
    }
}
