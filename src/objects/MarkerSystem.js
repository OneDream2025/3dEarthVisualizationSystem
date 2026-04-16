import { EventEmitter } from '../core/EventEmitter.js';
import { ShaderProgram } from '../core/WebGLRenderer.js';
import { latLonToVector3, EARTH_RADIUS } from '../utils/MathUtils.js';
import {
    MarkerVertexShader,
    MarkerFragmentShader
} from '../shaders/Shaders.js';

export class MarkerPoint {
    constructor(options = {}) {
        this.id = options.id || Math.random().toString(36).substr(2, 9);
        this.lat = options.lat || 0;
        this.lon = options.lon || 0;
        this.name = options.name || '';
        this.description = options.description || '';
        this.color = options.color || [1, 0.3, 0.3, 1];
        this.size = options.size || 10;
        this.category = options.category || '默认';
        this.data = options.data || null;
        
        this.position = latLonToVector3(this.lat, this.lon, EARTH_RADIUS);
        
        this.visible = true;
        this.alpha = 1.0;
        this.targetAlpha = 1.0;
    }

    setPosition(lat, lon) {
        this.lat = lat;
        this.lon = lon;
        this.position = latLonToVector3(lat, lon, EARTH_RADIUS);
    }

    setColor(r, g, b, a = 1) {
        this.color = [r, g, b, a];
    }
}

export class MarkerSystem extends EventEmitter {
    constructor(gl) {
        super();
        this.gl = gl;
        this.markers = [];
        this.program = null;
        this.buffers = {};
        this.hoveredMarker = null;
        this.selectedMarker = null;
        
        this.maxMarkers = 1000;
        this.vertexData = new Float32Array(this.maxMarkers * 10);
        this.markerCount = 0;
        
        this.filter = {
            categories: [],
            keyword: ''
        };
        
        this.alphaAnimationSpeed = 0.15;
        
        this.init();
    }

    init() {
        this.createShader();
        this.createBuffers();
    }

    createShader() {
        this.program = new ShaderProgram(this.gl, MarkerVertexShader, MarkerFragmentShader);
    }

    createBuffers() {
        const gl = this.gl;
        
        this.buffers.vertex = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.vertex);
        gl.bufferData(gl.ARRAY_BUFFER, this.vertexData.byteLength, gl.DYNAMIC_DRAW);
    }

    addMarker(options) {
        if (this.markers.length >= this.maxMarkers) {
            console.warn('Maximum marker limit reached');
            return null;
        }
        
        const marker = new MarkerPoint(options);
        this.markers.push(marker);
        this.updateBufferData();
        
        this.emit('markerAdded', marker);
        return marker;
    }

    removeMarker(id) {
        const index = this.markers.findIndex(m => m.id === id);
        if (index === -1) return false;
        
        const marker = this.markers.splice(index, 1)[0];
        this.updateBufferData();
        
        this.emit('markerRemoved', marker);
        return true;
    }

    clearMarkers() {
        this.markers = [];
        this.markerCount = 0;
        this.updateBufferData();
        this.emit('markersCleared');
    }

    updateBufferData() {
        this.markerCount = this.markers.length;
        
        for (let i = 0; i < this.markerCount; i++) {
            const marker = this.markers[i];
            const offset = i * 10;
            
            this.vertexData[offset + 0] = marker.position.x;
            this.vertexData[offset + 1] = marker.position.y;
            this.vertexData[offset + 2] = marker.position.z;
            this.vertexData[offset + 3] = 0;
            this.vertexData[offset + 4] = 0;
            this.vertexData[offset + 5] = marker.color[0];
            this.vertexData[offset + 6] = marker.color[1];
            this.vertexData[offset + 7] = marker.color[2];
            this.vertexData[offset + 8] = marker.color[3] * marker.alpha;
            this.vertexData[offset + 9] = marker.size;
        }
        
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.vertex);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertexData.subarray(0, this.markerCount * 10));
    }

    setFilter(options = {}) {
        const { categories, keyword } = options;
        
        if (categories !== undefined) {
            this.filter.categories = categories;
        }
        if (keyword !== undefined) {
            this.filter.keyword = keyword;
        }
        
        this.applyFilter();
        this.emit('filterChanged', { 
            visibleCount: this.getVisibleCount(), 
            totalCount: this.markers.length 
        });
    }

    applyFilter() {
        const hasCategoryFilter = this.filter.categories && this.filter.categories.length > 0;
        const hasKeywordFilter = this.filter.keyword && this.filter.keyword.trim() !== '';
        const keyword = hasKeywordFilter ? this.filter.keyword.toLowerCase() : '';
        
        this.markers.forEach(marker => {
            let shouldBeVisible = true;
            
            if (hasCategoryFilter) {
                shouldBeVisible = this.filter.categories.includes(marker.category);
            }
            
            if (shouldBeVisible && hasKeywordFilter) {
                shouldBeVisible = marker.name.toLowerCase().includes(keyword);
            }
            
            marker.visible = shouldBeVisible;
            marker.targetAlpha = shouldBeVisible ? 1.0 : 0.0;
        });
    }

    updateAlphaAnimation() {
        let needsUpdate = false;
        
        this.markers.forEach(marker => {
            if (Math.abs(marker.alpha - marker.targetAlpha) > 0.01) {
                marker.alpha += (marker.targetAlpha - marker.alpha) * this.alphaAnimationSpeed;
                needsUpdate = true;
            } else {
                marker.alpha = marker.targetAlpha;
            }
        });
        
        if (needsUpdate) {
            this.updateBufferData();
        }
    }

    getVisibleCount() {
        return this.markers.filter(m => m.visible).length;
    }

    getAllCategories() {
        const categories = new Map();
        this.markers.forEach(marker => {
            if (!categories.has(marker.category)) {
                categories.set(marker.category, marker.color);
            }
        });
        return Array.from(categories.entries()).map(([name, color]) => ({ name, color }));
    }

    getAllMarkers() {
        return this.markers;
    }

    render(viewMatrix, projectionMatrix, cameraPosition) {
        if (this.markerCount === 0) return;
        
        const gl = this.gl;
        
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        
        this.program.use();
        
        this.program.setUniform('uViewMatrix', viewMatrix);
        this.program.setUniform('uProjectionMatrix', projectionMatrix);
        this.program.setUniform('uCameraPosition', new Float32Array([
            cameraPosition.x, cameraPosition.y, cameraPosition.z
        ]));
        
        const cameraRight = this.calculateCameraRight(cameraPosition);
        const cameraUp = { x: 0, y: 1, z: 0 };
        
        this.program.setUniform('uCameraRight', new Float32Array([
            cameraRight.x, cameraRight.y, cameraRight.z
        ]));
        this.program.setUniform('uCameraUp', new Float32Array([
            cameraUp.x, cameraUp.y, cameraUp.z
        ]));
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.vertex);
        
        const posLoc = this.program.getAttribute('aPosition');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 40, 0);
        
        const offsetLoc = this.program.getAttribute('aOffset');
        gl.enableVertexAttribArray(offsetLoc);
        gl.vertexAttribPointer(offsetLoc, 2, gl.FLOAT, false, 40, 12);
        
        const colorLoc = this.program.getAttribute('aColor');
        gl.enableVertexAttribArray(colorLoc);
        gl.vertexAttribPointer(colorLoc, 4, gl.FLOAT, false, 40, 20);
        
        const sizeLoc = this.program.getAttribute('aSize');
        gl.enableVertexAttribArray(sizeLoc);
        gl.vertexAttribPointer(sizeLoc, 1, gl.FLOAT, false, 40, 36);
        
        gl.drawArrays(gl.POINTS, 0, this.markerCount);
        
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    calculateCameraRight(cameraPosition) {
        const forward = {
            x: -cameraPosition.x,
            y: -cameraPosition.y,
            z: -cameraPosition.z
        };
        
        const len = Math.sqrt(forward.x * forward.x + forward.y * forward.y + forward.z * forward.z);
        forward.x /= len;
        forward.y /= len;
        forward.z /= len;
        
        const up = { x: 0, y: 1, z: 0 };
        
        const right = {
            x: up.y * forward.z - up.z * forward.y,
            y: up.z * forward.x - up.x * forward.z,
            z: up.x * forward.y - up.y * forward.x
        };
        
        const rightLen = Math.sqrt(right.x * right.x + right.y * right.y + right.z * right.z);
        return {
            x: right.x / rightLen,
            y: right.y / rightLen,
            z: right.z / rightLen
        };
    }

    getMarkerAtPosition(screenX, screenY, canvasWidth, canvasHeight, viewMatrix, projectionMatrix) {
        const gl = this.gl;
        
        for (let i = 0; i < this.markers.length; i++) {
            const marker = this.markers[i];
            const screenPos = this.worldToScreen(
                marker.position,
                viewMatrix,
                projectionMatrix,
                canvasWidth,
                canvasHeight
            );
            
            const dx = screenX - screenPos.x;
            const dy = screenY - screenPos.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (distance < marker.size * 2) {
                return marker;
            }
        }
        
        return null;
    }

    worldToScreen(position, viewMatrix, projectionMatrix, width, height) {
        const x = position.x;
        const y = position.y;
        const z = position.z;
        
        const vx = viewMatrix[0] * x + viewMatrix[4] * y + viewMatrix[8] * z + viewMatrix[12];
        const vy = viewMatrix[1] * x + viewMatrix[5] * y + viewMatrix[9] * z + viewMatrix[13];
        const vz = viewMatrix[2] * x + viewMatrix[6] * y + viewMatrix[10] * z + viewMatrix[14];
        const vw = viewMatrix[3] * x + viewMatrix[7] * y + viewMatrix[11] * z + viewMatrix[15];
        
        const px = projectionMatrix[0] * vx + projectionMatrix[4] * vy + projectionMatrix[8] * vz + projectionMatrix[12] * vw;
        const py = projectionMatrix[1] * vx + projectionMatrix[5] * vy + projectionMatrix[9] * vz + projectionMatrix[13] * vw;
        const pw = projectionMatrix[3] * vx + projectionMatrix[7] * vy + projectionMatrix[11] * vz + projectionMatrix[15] * vw;
        
        return {
            x: (px / pw + 1) * width / 2,
            y: (1 - py / pw) * height / 2
        };
    }

    setMarkerColor(id, color) {
        const marker = this.markers.find(m => m.id === id);
        if (marker) {
            marker.color = color;
            this.updateBufferData();
        }
    }

    setMarkerSize(id, size) {
        const marker = this.markers.find(m => m.id === id);
        if (marker) {
            marker.size = size;
            this.updateBufferData();
        }
    }

    getMarkerById(id) {
        return this.markers.find(m => m.id === id);
    }

    destroy() {
        const gl = this.gl;
        gl.deleteBuffer(this.buffers.vertex);
        this.program.destroy();
    }
}
