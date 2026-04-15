import { Matrix4 } from '../utils/Matrix4.js';

const SIMPLE_VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aNormal;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;

varying vec3 vNormal;

void main() {
    vNormal = mat3(uModelMatrix) * aNormal;
    vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
    gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
}
`;

const SIMPLE_FRAGMENT_SHADER = `
precision mediump float;

varying vec3 vNormal;

void main() {
    vec3 normal = normalize(vNormal);
    vec3 lightDir = normalize(vec3(1.0, 0.5, 1.0));
    
    float diff = max(dot(normal, lightDir), 0.0);
    float ambient = 0.4;
    
    vec3 earthColor = vec3(0.15, 0.45, 0.75);
    vec3 color = earthColor * (ambient + diff * 0.6);
    
    gl_FragColor = vec4(color, 1.0);
}
`;

const ATMOSPHERE_VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aNormal;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;

varying vec3 vNormal;
varying vec3 vPosition;

void main() {
    vNormal = mat3(uModelMatrix) * aNormal;
    vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
    vPosition = worldPos.xyz;
    gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
}
`;

const ATMOSPHERE_FRAGMENT_SHADER = `
precision mediump float;

varying vec3 vNormal;
varying vec3 vPosition;

uniform vec3 uCameraPosition;

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(uCameraPosition - vPosition);
    
    float intensity = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.5);
    vec3 atmosphereColor = vec3(0.3, 0.6, 1.0);
    
    gl_FragColor = vec4(atmosphereColor, intensity * 0.7);
}
`;

export class Earth {
    constructor(options = {}) {
        this.radius = options.radius || 1.0;
        this.segments = options.segments || 48;
        this.rotationSpeed = options.rotationSpeed || 0.15;
        this.autoRotate = options.autoRotate !== undefined ? options.autoRotate : true;
        this.showClouds = false;
        this.showAtmosphere = true;
        
        this.rotation = 0;
        this.modelMatrix = new Matrix4();
        
        this.program = null;
        this.atmosphereProgram = null;
        this.initialized = false;
    }

    init(gl) {
        this.gl = gl;
        this.createSphere();
        
        this.program = this.renderer.createProgram(SIMPLE_VERTEX_SHADER, SIMPLE_FRAGMENT_SHADER);
        this.atmosphereProgram = this.renderer.createProgram(ATMOSPHERE_VERTEX_SHADER, ATMOSPHERE_FRAGMENT_SHADER);
        
        if (!this.program) {
            console.error('FAILED to create Earth program!');
            return;
        }
        console.log('Earth program created successfully');
        
        this.setupUniforms();
        this.initialized = true;
    }

    createSphere() {
        const { radius, segments } = this;
        const vertices = [];
        const normals = [];
        const indices = [];

        for (let lat = 0; lat <= segments; lat++) {
            const theta = lat * Math.PI / segments;
            const sinTheta = Math.sin(theta);
            const cosTheta = Math.cos(theta);

            for (let lon = 0; lon <= segments; lon++) {
                const phi = lon * 2 * Math.PI / segments;
                const x = Math.cos(phi) * sinTheta;
                const y = cosTheta;
                const z = Math.sin(phi) * sinTheta;

                vertices.push(radius * x, radius * y, radius * z);
                normals.push(x, y, z);
            }
        }

        for (let lat = 0; lat < segments; lat++) {
            for (let lon = 0; lon < segments; lon++) {
                const first = lat * (segments + 1) + lon;
                const second = first + segments + 1;
                indices.push(first, second, first + 1);
                indices.push(second, second + 1, first + 1);
            }
        }

        this.vertexBuffer = this.renderer.createBuffer(new Float32Array(vertices));
        this.normalBuffer = this.renderer.createBuffer(new Float32Array(normals));
        this.indexBuffer = this.renderer.createBuffer(new Uint16Array(indices), this.gl.ELEMENT_ARRAY_BUFFER);
        this.indexCount = indices.length;
        
        console.log('Sphere created:', this.indexCount, 'indices');
    }

    setupUniforms() {
        this.uniforms = {
            modelMatrix: this.gl.getUniformLocation(this.program, 'uModelMatrix'),
            viewMatrix: this.gl.getUniformLocation(this.program, 'uViewMatrix'),
            projectionMatrix: this.gl.getUniformLocation(this.program, 'uProjectionMatrix')
        };

        this.atmosphereUniforms = {
            modelMatrix: this.gl.getUniformLocation(this.atmosphereProgram, 'uModelMatrix'),
            viewMatrix: this.gl.getUniformLocation(this.atmosphereProgram, 'uViewMatrix'),
            projectionMatrix: this.gl.getUniformLocation(this.atmosphereProgram, 'uProjectionMatrix'),
            cameraPosition: this.gl.getUniformLocation(this.atmosphereProgram, 'uCameraPosition')
        };

        this.attribs = {
            position: this.gl.getAttribLocation(this.program, 'aPosition'),
            normal: this.gl.getAttribLocation(this.program, 'aNormal')
        };
        
        console.log('Uniform locations:', this.uniforms);
    }

    update(deltaTime) {
        if (this.autoRotate) {
            this.rotation += this.rotationSpeed * deltaTime;
        }
    }

    render(gl, projectionMatrix, viewMatrix) {
        if (!this.initialized) return;
        
        this.renderEarth(gl, projectionMatrix, viewMatrix);
        
        if (this.showAtmosphere) {
            this.renderAtmosphere(gl, projectionMatrix, viewMatrix);
        }
    }

    renderEarth(gl, projectionMatrix, viewMatrix) {
        gl.useProgram(this.program);
        
        this.modelMatrix.identity().rotateY(this.rotation);
        
        gl.uniformMatrix4fv(this.uniforms.modelMatrix, false, this.modelMatrix.elements);
        gl.uniformMatrix4fv(this.uniforms.viewMatrix, false, viewMatrix.elements);
        gl.uniformMatrix4fv(this.uniforms.projectionMatrix, false, projectionMatrix.elements);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.enableVertexAttribArray(this.attribs.position);
        gl.vertexAttribPointer(this.attribs.position, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.enableVertexAttribArray(this.attribs.normal);
        gl.vertexAttribPointer(this.attribs.normal, 3, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    renderAtmosphere(gl, projectionMatrix, viewMatrix) {
        gl.useProgram(this.atmosphereProgram);
        
        const atmosphereMatrix = new Matrix4()
            .identity()
            .rotateY(this.rotation)
            .scale(1.12, 1.12, 1.12);
        
        gl.uniformMatrix4fv(this.atmosphereUniforms.modelMatrix, false, atmosphereMatrix.elements);
        gl.uniformMatrix4fv(this.atmosphereUniforms.viewMatrix, false, viewMatrix.elements);
        gl.uniformMatrix4fv(this.atmosphereUniforms.projectionMatrix, false, projectionMatrix.elements);
        
        const invView = viewMatrix.clone().invert();
        const cameraPosition = [
            invView.elements[12],
            invView.elements[13],
            invView.elements[14]
        ];
        gl.uniform3fv(this.atmosphereUniforms.cameraPosition, cameraPosition);
        
        const positionLoc = gl.getAttribLocation(this.atmosphereProgram, 'aPosition');
        const normalLoc = gl.getAttribLocation(this.atmosphereProgram, 'aNormal');
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.enableVertexAttribArray(positionLoc);
        gl.vertexAttribPointer(positionLoc, 3, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.normalBuffer);
        gl.enableVertexAttribArray(normalLoc);
        gl.vertexAttribPointer(normalLoc, 3, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
        gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    latLonToVector3(lat, lon, radius = this.radius) {
        const phi = (90 - lat) * Math.PI / 180;
        const theta = lon * Math.PI / 180;
        
        const x = radius * Math.sin(phi) * Math.cos(theta);
        const y = radius * Math.cos(phi);
        const z = radius * Math.sin(phi) * Math.sin(theta);
        
        return [x, y, z];
    }
}
