import { EventEmitter } from '../core/EventEmitter.js';
import { ShaderProgram } from '../core/WebGLRenderer.js';
import { 
    createSphereGeometry, 
    EARTH_RADIUS,
    latLonToVector3
} from '../utils/MathUtils.js';
import {
    HeatmapVertexShader,
    HeatmapFragmentShader
} from '../shaders/Shaders.js';

export class HeatmapSystem extends EventEmitter {
    constructor(gl) {
        super();
        this.gl = gl;
        this.geometry = null;
        this.program = null;
        this.buffers = {};
        this.heatmapTexture = null;
        this.opacity = 0.6;
        this.data = [];
        this.resolution = 256;
        
        this.init();
    }

    init() {
        this.createGeometry();
        this.createShader();
        this.createBuffers();
        this.createEmptyTexture();
    }

    createGeometry() {
        this.geometry = createSphereGeometry(EARTH_RADIUS * 1.001, 64, 32);
    }

    createShader() {
        this.program = new ShaderProgram(this.gl, HeatmapVertexShader, HeatmapFragmentShader);
    }

    createBuffers() {
        const gl = this.gl;
        
        this.buffers.position = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.position);
        gl.bufferData(gl.ARRAY_BUFFER, this.geometry.vertices, gl.STATIC_DRAW);
        
        this.buffers.texCoord = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.texCoord);
        gl.bufferData(gl.ARRAY_BUFFER, this.geometry.uvs, gl.STATIC_DRAW);
        
        this.buffers.index = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.geometry.indices, gl.STATIC_DRAW);
    }

    createEmptyTexture() {
        const gl = this.gl;
        this.heatmapTexture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.heatmapTexture);
        
        const data = new Uint8Array(this.resolution * this.resolution);
        gl.texImage2D(
            gl.TEXTURE_2D, 
            0, 
            gl.ALPHA, 
            this.resolution, 
            this.resolution, 
            0, 
            gl.ALPHA, 
            gl.UNSIGNED_BYTE, 
            data
        );
        
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }

    setData(points) {
        this.data = points;
        this.updateTexture();
    }

    addPoint(lat, lon, intensity = 1.0) {
        this.data.push({ lat, lon, intensity });
        this.updateTexture();
    }

    clearData() {
        this.data = [];
        this.updateTexture();
    }

    updateTexture() {
        const gl = this.gl;
        const data = new Uint8Array(this.resolution * this.resolution);
        
        const kernelSize = 15;
        const kernelRadius = kernelSize / 2;
        
        for (const point of this.data) {
            const u = (point.lon + 180) / 360;
            const v = (90 - point.lat) / 180;
            
            const x = Math.floor(u * this.resolution);
            const y = Math.floor(v * this.resolution);
            
            for (let ky = -kernelRadius; ky <= kernelRadius; ky++) {
                for (let kx = -kernelRadius; kx <= kernelRadius; kx++) {
                    const px = x + kx;
                    const py = y + ky;
                    
                    if (px < 0 || px >= this.resolution || py < 0 || py >= this.resolution) continue;
                    
                    const dist = Math.sqrt(kx * kx + ky * ky);
                    if (dist > kernelRadius) continue;
                    
                    const falloff = 1 - (dist / kernelRadius);
                    const value = point.intensity * falloff * 255;
                    
                    const index = py * this.resolution + px;
                    data[index] = Math.max(data[index], Math.min(255, value));
                }
            }
        }
        
        gl.bindTexture(gl.TEXTURE_2D, this.heatmapTexture);
        gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            this.resolution,
            this.resolution,
            gl.ALPHA,
            gl.UNSIGNED_BYTE,
            data
        );
    }

    setOpacity(opacity) {
        this.opacity = opacity;
    }

    render(modelMatrix, viewMatrix, projectionMatrix) {
        if (this.data.length === 0) return;
        
        const gl = this.gl;
        
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        
        this.program.use();
        
        this.program.setUniform('uModelMatrix', modelMatrix);
        this.program.setUniform('uViewMatrix', viewMatrix);
        this.program.setUniform('uProjectionMatrix', projectionMatrix);
        this.program.setUniform('uOpacity', this.opacity);
        
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.heatmapTexture);
        this.program.setUniformInt('uHeatmapTexture', 0);
        
        const posLoc = this.program.getAttribute('aPosition');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.position);
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
        
        const texLoc = this.program.getAttribute('aTexCoord');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.texCoord);
        gl.enableVertexAttribArray(texLoc);
        gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.index);
        gl.drawElements(gl.TRIANGLES, this.geometry.indices.length, gl.UNSIGNED_SHORT, 0);
        
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    destroy() {
        const gl = this.gl;
        gl.deleteTexture(this.heatmapTexture);
        gl.deleteBuffer(this.buffers.position);
        gl.deleteBuffer(this.buffers.texCoord);
        gl.deleteBuffer(this.buffers.index);
        this.program.destroy();
    }
}
