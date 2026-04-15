import { EventEmitter } from '../core/EventEmitter.js';
import { ShaderProgram } from '../core/WebGLRenderer.js';
import { 
    createSphereGeometry, 
    EARTH_RADIUS, 
    mat4Identity,
    mat4RotateY
} from '../utils/MathUtils.js';
import {
    EarthVertexShader,
    EarthFragmentShader,
    AtmosphereVertexShader,
    AtmosphereFragmentShader,
    CloudsVertexShader,
    CloudsFragmentShader
} from '../shaders/Shaders.js';

export class Earth extends EventEmitter {
    constructor(gl) {
        super();
        this.gl = gl;
        this.radius = EARTH_RADIUS;
        this.rotation = 0;
        this.rotationSpeed = 0.002;
        this.autoRotate = true;
        
        this.geometry = null;
        this.earthProgram = null;
        this.atmosphereProgram = null;
        this.cloudsProgram = null;
        
        this.earthTexture = null;
        this.nightTexture = null;
        this.cloudTexture = null;
        
        this.showAtmosphere = true;
        this.showClouds = true;
        
        this.buffers = {
            position: null,
            normal: null,
            texCoord: null,
            index: null
        };
        
        this.init();
    }

    init() {
        this.createGeometry();
        this.createShaders();
        this.createBuffers();
    }

    createGeometry() {
        this.geometry = createSphereGeometry(this.radius, 64, 32);
        this.atmosphereGeometry = createSphereGeometry(this.radius * 1.02, 64, 32);
        this.cloudsGeometry = createSphereGeometry(this.radius * 1.01, 64, 32);
    }

    createShaders() {
        this.earthProgram = new ShaderProgram(this.gl, EarthVertexShader, EarthFragmentShader);
        this.atmosphereProgram = new ShaderProgram(this.gl, AtmosphereVertexShader, AtmosphereFragmentShader);
        this.cloudsProgram = new ShaderProgram(this.gl, CloudsVertexShader, CloudsFragmentShader);
    }

    createBuffers() {
        const gl = this.gl;
        
        this.buffers.position = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.position);
        gl.bufferData(gl.ARRAY_BUFFER, this.geometry.vertices, gl.STATIC_DRAW);
        
        this.buffers.normal = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.normal);
        gl.bufferData(gl.ARRAY_BUFFER, this.geometry.normals, gl.STATIC_DRAW);
        
        this.buffers.texCoord = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.texCoord);
        gl.bufferData(gl.ARRAY_BUFFER, this.geometry.uvs, gl.STATIC_DRAW);
        
        this.buffers.index = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.geometry.indices, gl.STATIC_DRAW);
        
        this.buffers.atmospherePosition = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.atmospherePosition);
        gl.bufferData(gl.ARRAY_BUFFER, this.atmosphereGeometry.vertices, gl.STATIC_DRAW);
        
        this.buffers.atmosphereNormal = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.atmosphereNormal);
        gl.bufferData(gl.ARRAY_BUFFER, this.atmosphereGeometry.normals, gl.STATIC_DRAW);
        
        this.buffers.cloudsPosition = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.cloudsPosition);
        gl.bufferData(gl.ARRAY_BUFFER, this.cloudsGeometry.vertices, gl.STATIC_DRAW);
        
        this.buffers.cloudsTexCoord = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.cloudsTexCoord);
        gl.bufferData(gl.ARRAY_BUFFER, this.cloudsGeometry.uvs, gl.STATIC_DRAW);
    }

    async loadTextures(earthUrl, nightUrl, cloudUrl) {
        const gl = this.gl;
        
        const loadTexture = (url) => {
            return new Promise((resolve, reject) => {
                const texture = gl.createTexture();
                const image = new Image();
                
                image.onload = () => {
                    gl.bindTexture(gl.TEXTURE_2D, texture);
                    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
                    gl.generateMipmap(gl.TEXTURE_2D);
                    resolve(texture);
                };
                
                image.onerror = () => {
                    console.warn(`Failed to load texture: ${url}, using fallback`);
                    resolve(this.createFallbackTexture());
                };
                
                image.crossOrigin = 'anonymous';
                image.src = url;
            });
        };
        
        const textures = await Promise.all([
            loadTexture(earthUrl),
            loadTexture(nightUrl),
            cloudUrl ? loadTexture(cloudUrl) : Promise.resolve(this.createCloudTexture())
        ]);
        
        this.earthTexture = textures[0];
        this.nightTexture = textures[1];
        this.cloudTexture = textures[2];
    }

    createFallbackTexture() {
        const gl = this.gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        
        const size = 256;
        const data = new Uint8Array(size * size * 4);
        
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const i = (y * size + x) * 4;
                const lat = (y / size - 0.5) * 180;
                const lon = (x / size - 0.5) * 360;
                
                const isLand = this.isLand(lat, lon);
                
                if (isLand) {
                    data[i] = 34 + Math.random() * 30;
                    data[i + 1] = 139 + Math.random() * 30;
                    data[i + 2] = 34 + Math.random() * 30;
                } else {
                    data[i] = 0;
                    data[i + 1] = 50 + Math.random() * 30;
                    data[i + 2] = 100 + Math.random() * 50;
                }
                data[i + 3] = 255;
            }
        }
        
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        
        return texture;
    }

    isLand(lat, lon) {
        const absLat = Math.abs(lat);
        if (absLat > 70) return false;
        if (absLat < 10 && lon > -80 && lon < -10) return true;
        if (absLat < 35 && lon > -130 && lon < -60) return true;
        if (absLat < 55 && lon > -10 && lon < 60) return true;
        if (absLat < 40 && lon > 60 && lon < 150) return true;
        if (lat > -45 && lat < -10 && lon > 110 && lon < 155) return true;
        if (lat > -35 && lat < 35 && lon > -20 && lon < 55) return true;
        return false;
    }

    createCloudTexture() {
        const gl = this.gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        
        const size = 128;
        const data = new Uint8Array(size * size);
        
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const i = y * size + x;
                const noise = Math.random();
                data[i] = noise > 0.7 ? Math.floor((noise - 0.7) * 850) : 0;
            }
        }
        
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, size, size, 0, gl.ALPHA, gl.UNSIGNED_BYTE, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        
        return texture;
    }

    update(deltaTime) {
        if (this.autoRotate) {
            this.rotation += this.rotationSpeed * deltaTime;
        }
    }

    render(viewMatrix, projectionMatrix, cameraPosition, time) {
        const gl = this.gl;
        
        const modelMatrix = mat4RotateY(this.rotation);
        
        this.renderEarth(modelMatrix, viewMatrix, projectionMatrix, time);
        
        if (this.showAtmosphere) {
            this.renderAtmosphere(modelMatrix, viewMatrix, projectionMatrix, cameraPosition);
        }
        
        if (this.showClouds) {
            this.renderClouds(modelMatrix, viewMatrix, projectionMatrix, time);
        }
    }

    renderEarth(modelMatrix, viewMatrix, projectionMatrix, time) {
        const gl = this.gl;
        
        this.earthProgram.use();
        
        this.earthProgram.setUniform('uModelMatrix', modelMatrix);
        this.earthProgram.setUniform('uViewMatrix', viewMatrix);
        this.earthProgram.setUniform('uProjectionMatrix', projectionMatrix);
        this.earthProgram.setUniform('uLightDirection', new Float32Array([1, 0.5, 1]));
        this.earthProgram.setUniform('uTime', time);
        
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.earthTexture);
        this.earthProgram.setUniformInt('uEarthTexture', 0);
        
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.nightTexture);
        this.earthProgram.setUniformInt('uNightTexture', 1);
        
        const posLoc = this.earthProgram.getAttribute('aPosition');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.position);
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
        
        const normLoc = this.earthProgram.getAttribute('aNormal');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.normal);
        gl.enableVertexAttribArray(normLoc);
        gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);
        
        const texLoc = this.earthProgram.getAttribute('aTexCoord');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.texCoord);
        gl.enableVertexAttribArray(texLoc);
        gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.index);
        gl.drawElements(gl.TRIANGLES, this.geometry.indices.length, gl.UNSIGNED_SHORT, 0);
    }

    renderAtmosphere(modelMatrix, viewMatrix, projectionMatrix, cameraPosition) {
        const gl = this.gl;
        
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        
        this.atmosphereProgram.use();
        
        this.atmosphereProgram.setUniform('uModelMatrix', modelMatrix);
        this.atmosphereProgram.setUniform('uViewMatrix', viewMatrix);
        this.atmosphereProgram.setUniform('uProjectionMatrix', projectionMatrix);
        this.atmosphereProgram.setUniform('uLightDirection', new Float32Array([1, 0.5, 1]));
        this.atmosphereProgram.setUniform('uCameraPosition', new Float32Array([
            cameraPosition.x, cameraPosition.y, cameraPosition.z
        ]));
        this.atmosphereProgram.setUniform('uAtmosphereColor', new Float32Array([0.3, 0.6, 1.0]));
        
        const posLoc = this.atmosphereProgram.getAttribute('aPosition');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.atmospherePosition);
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
        
        const normLoc = this.atmosphereProgram.getAttribute('aNormal');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.atmosphereNormal);
        gl.enableVertexAttribArray(normLoc);
        gl.vertexAttribPointer(normLoc, 3, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.index);
        gl.drawElements(gl.TRIANGLES, this.geometry.indices.length, gl.UNSIGNED_SHORT, 0);
        
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    renderClouds(modelMatrix, viewMatrix, projectionMatrix, time) {
        const gl = this.gl;
        
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        
        this.cloudsProgram.use();
        
        this.cloudsProgram.setUniform('uModelMatrix', modelMatrix);
        this.cloudsProgram.setUniform('uViewMatrix', viewMatrix);
        this.cloudsProgram.setUniform('uProjectionMatrix', projectionMatrix);
        this.cloudsProgram.setUniform('uLightDirection', new Float32Array([1, 0.5, 1]));
        this.cloudsProgram.setUniform('uTime', time);
        
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.cloudTexture);
        this.cloudsProgram.setUniformInt('uCloudTexture', 0);
        
        const posLoc = this.cloudsProgram.getAttribute('aPosition');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.cloudsPosition);
        gl.enableVertexAttribArray(posLoc);
        gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
        
        const texLoc = this.cloudsProgram.getAttribute('aTexCoord');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.cloudsTexCoord);
        gl.enableVertexAttribArray(texLoc);
        gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.index);
        gl.drawElements(gl.TRIANGLES, this.geometry.indices.length, gl.UNSIGNED_SHORT, 0);
        
        gl.depthMask(true);
        gl.disable(gl.BLEND);
    }

    setRotationSpeed(speed) {
        this.rotationSpeed = speed;
    }

    setAutoRotate(enabled) {
        this.autoRotate = enabled;
    }

    setAtmosphereVisible(visible) {
        this.showAtmosphere = visible;
    }

    setCloudsVisible(visible) {
        this.showClouds = visible;
    }

    destroy() {
        const gl = this.gl;
        
        if (this.earthTexture) gl.deleteTexture(this.earthTexture);
        if (this.nightTexture) gl.deleteTexture(this.nightTexture);
        if (this.cloudTexture) gl.deleteTexture(this.cloudTexture);
        
        Object.values(this.buffers).forEach(buffer => {
            if (buffer) gl.deleteBuffer(buffer);
        });
        
        this.earthProgram.destroy();
        this.atmosphereProgram.destroy();
        this.cloudsProgram.destroy();
    }
}
