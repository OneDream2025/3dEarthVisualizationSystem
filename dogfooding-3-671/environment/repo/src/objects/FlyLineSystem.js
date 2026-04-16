import { EventEmitter } from '../core/EventEmitter.js';
import { ShaderProgram } from '../core/WebGLRenderer.js';
import { 
    latLonToVector3, 
    createArcPath, 
    EARTH_RADIUS 
} from '../utils/MathUtils.js';
import {
    FlyLineVertexShader,
    FlyLineFragmentShader,
    ParticleVertexShader,
    ParticleFragmentShader
} from '../shaders/Shaders.js';

export class FlyLine {
    constructor(options = {}) {
        this.id = options.id || Math.random().toString(36).substr(2, 9);
        this.startLat = options.startLat || 0;
        this.startLon = options.startLon || 0;
        this.endLat = options.endLat || 0;
        this.endLon = options.endLon || 0;
        this.color = options.color || [0.3, 0.8, 1.0];
        this.speed = options.speed || 0.5;
        this.heightFactor = options.heightFactor || 0.3;
        this.trailLength = options.trailLength || 0.2;
        
        this.startPos = latLonToVector3(this.startLat, this.startLon, EARTH_RADIUS);
        this.endPos = latLonToVector3(this.endLat, this.endLon, EARTH_RADIUS);
        
        this.path = createArcPath(this.startPos, this.endPos, 64, this.heightFactor);
    }
}

export class FlyLineSystem extends EventEmitter {
    constructor(gl) {
        super();
        this.gl = gl;
        this.flyLines = [];
        this.particles = [];
        
        this.lineProgram = null;
        this.particleProgram = null;
        
        this.buffers = {};
        this.maxSegments = 64;
        this.maxLines = 100;
        this.maxParticles = 1000;
        
        this.lineVertexData = new Float32Array(this.maxLines * this.maxSegments * 4);
        this.particleVertexData = new Float32Array(this.maxParticles * 12);
        
        this.lineCount = 0;
        this.particleCount = 0;
        
        this.init();
    }

    init() {
        this.createShaders();
        this.createBuffers();
    }

    createShaders() {
        this.lineProgram = new ShaderProgram(this.gl, FlyLineVertexShader, FlyLineFragmentShader);
        this.particleProgram = new ShaderProgram(this.gl, ParticleVertexShader, ParticleFragmentShader);
    }

    createBuffers() {
        const gl = this.gl;
        
        this.buffers.lineVertex = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.lineVertex);
        gl.bufferData(gl.ARRAY_BUFFER, this.lineVertexData.byteLength, gl.DYNAMIC_DRAW);
        
        this.buffers.particleVertex = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.particleVertex);
        gl.bufferData(gl.ARRAY_BUFFER, this.particleVertexData.byteLength, gl.DYNAMIC_DRAW);
    }

    addFlyLine(options) {
        if (this.flyLines.length >= this.maxLines) {
            console.warn('Maximum fly line limit reached');
            return null;
        }
        
        const flyLine = new FlyLine(options);
        this.flyLines.push(flyLine);
        this.updateLineBufferData();
        
        const particleCount = Math.floor(Math.random() * 3) + 2;
        for (let i = 0; i < particleCount; i++) {
            this.addParticle(flyLine);
        }
        
        this.emit('flyLineAdded', flyLine);
        return flyLine;
    }

    addParticle(flyLine) {
        if (this.particles.length >= this.maxParticles) return;
        
        const particle = {
            flyLineId: flyLine.id,
            progress: Math.random(),
            speed: flyLine.speed * (0.8 + Math.random() * 0.4),
            startPos: flyLine.startPos,
            endPos: flyLine.endPos,
            height: flyLine.heightFactor * EARTH_RADIUS
        };
        
        this.particles.push(particle);
        this.particleCount = this.particles.length;
    }

    removeFlyLine(id) {
        const index = this.flyLines.findIndex(f => f.id === id);
        if (index === -1) return false;
        
        const flyLine = this.flyLines.splice(index, 1)[0];
        this.particles = this.particles.filter(p => p.flyLineId !== id);
        this.particleCount = this.particles.length;
        
        this.updateLineBufferData();
        this.emit('flyLineRemoved', flyLine);
        return true;
    }

    clearFlyLines() {
        this.flyLines = [];
        this.particles = [];
        this.lineCount = 0;
        this.particleCount = 0;
        this.emit('flyLinesCleared');
    }

    updateLineBufferData() {
        this.lineCount = this.flyLines.length;
        
        let offset = 0;
        for (let i = 0; i < this.lineCount; i++) {
            const flyLine = this.flyLines[i];
            
            for (let j = 0; j < flyLine.path.length; j++) {
                const point = flyLine.path[j];
                const progress = j / (flyLine.path.length - 1);
                
                this.lineVertexData[offset++] = point.x;
                this.lineVertexData[offset++] = point.y;
                this.lineVertexData[offset++] = point.z;
                this.lineVertexData[offset++] = progress;
            }
        }
        
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.lineVertex);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.lineVertexData.subarray(0, offset));
    }

    updateParticleBufferData() {
        let offset = 0;
        
        for (let i = 0; i < this.particles.length; i++) {
            const particle = this.particles[i];
            
            this.particleVertexData[offset++] = 0;
            this.particleVertexData[offset++] = 0;
            this.particleVertexData[offset++] = 0;
            this.particleVertexData[offset++] = particle.progress;
            this.particleVertexData[offset++] = particle.startPos.x;
            this.particleVertexData[offset++] = particle.startPos.y;
            this.particleVertexData[offset++] = particle.startPos.z;
            this.particleVertexData[offset++] = particle.endPos.x;
            this.particleVertexData[offset++] = particle.endPos.y;
            this.particleVertexData[offset++] = particle.endPos.z;
            this.particleVertexData[offset++] = particle.height;
            this.particleVertexData[offset++] = particle.speed;
        }
        
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.particleVertex);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.particleVertexData.subarray(0, offset));
    }

    render(viewMatrix, projectionMatrix, time) {
        this.renderLines(viewMatrix, projectionMatrix, time);
        this.renderParticles(viewMatrix, projectionMatrix, time);
    }

    renderLines(viewMatrix, projectionMatrix, time) {
        if (this.lineCount === 0) return;
        
        const gl = this.gl;
        
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        
        this.lineProgram.use();
        
        this.lineProgram.setUniform('uViewMatrix', viewMatrix);
        this.lineProgram.setUniform('uProjectionMatrix', projectionMatrix);
        this.lineProgram.setUniform('uTime', time);
        this.lineProgram.setUniform('uSpeed', 0.3);
        this.lineProgram.setUniform('uTrailLength', 0.15);
        this.lineProgram.setUniform('uColor', new Float32Array([0.3, 0.8, 1.0]));
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.lineVertex);
        
        const posLoc = this.lineProgram.getAttribute('aPosition');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 16, 0);
        
        const progressLoc = this.lineProgram.getAttribute('aProgress');
        gl.enableVertexAttribArray(progressLoc);
        gl.vertexAttribPointer(progressLoc, 1, gl.FLOAT, false, 16, 12);
        
        for (let i = 0; i < this.lineCount; i++) {
            gl.drawArrays(gl.LINE_STRIP, i * this.maxSegments, this.maxSegments);
        }
        
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    renderParticles(viewMatrix, projectionMatrix, time) {
        if (this.particleCount === 0) return;
        
        this.updateParticleBufferData();
        
        const gl = this.gl;
        
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        
        this.particleProgram.use();
        
        this.particleProgram.setUniform('uViewMatrix', viewMatrix);
        this.particleProgram.setUniform('uProjectionMatrix', projectionMatrix);
        this.particleProgram.setUniform('uTime', time);
        this.particleProgram.setUniform('uSpeed', 0.3);
        this.particleProgram.setUniform('uColor', new Float32Array([1.0, 1.0, 1.0]));
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.particleVertex);
        
        const posLoc = this.particleProgram.getAttribute('aPosition');
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 48, 0);
        
        const progressLoc = this.particleProgram.getAttribute('aProgress');
        gl.enableVertexAttribArray(progressLoc);
        gl.vertexAttribPointer(progressLoc, 1, gl.FLOAT, false, 48, 12);
        
        const startLoc = this.particleProgram.getAttribute('aStartPos');
        gl.enableVertexAttribArray(startLoc);
        gl.vertexAttribPointer(startLoc, 3, gl.FLOAT, false, 48, 16);
        
        const endLoc = this.particleProgram.getAttribute('aEndPos');
        gl.enableVertexAttribArray(endLoc);
        gl.vertexAttribPointer(endLoc, 3, gl.FLOAT, false, 48, 28);
        
        const heightLoc = this.particleProgram.getAttribute('aHeight');
        gl.enableVertexAttribArray(heightLoc);
        gl.vertexAttribPointer(heightLoc, 1, gl.FLOAT, false, 48, 40);
        
        gl.drawArrays(gl.POINTS, 0, this.particleCount);
        
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    destroy() {
        const gl = this.gl;
        gl.deleteBuffer(this.buffers.lineVertex);
        gl.deleteBuffer(this.buffers.particleVertex);
        this.lineProgram.destroy();
        this.particleProgram.destroy();
    }
}
