import { Matrix4 } from '../utils/Matrix4.js';

const FLIGHTLINE_VERTEX_SHADER = `
attribute vec3 aPosition;
attribute float aAlpha;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;

varying float vAlpha;

void main() {
    vAlpha = aAlpha;
    vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
    gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
}
`;

const FLIGHTLINE_FRAGMENT_SHADER = `
precision mediump float;

varying float vAlpha;

uniform vec3 uColor;

void main() {
    gl_FragColor = vec4(uColor, vAlpha);
}
`;

const PARTICLE_VERTEX_SHADER = `
attribute vec3 aPosition;
attribute float aProgress;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uTime;
uniform float uDuration;

varying float vProgress;

void main() {
    float progress = mod(aProgress + uTime / uDuration, 1.0);
    vProgress = progress;
    
    vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
    gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
    gl_PointSize = 8.0 * (1.0 - distance(gl_Position.xyz, vec3(0.0)) * 0.1);
}
`;

const PARTICLE_FRAGMENT_SHADER = `
precision mediump float;

varying float vProgress;

uniform vec3 uColor;

void main() {
    vec2 center = gl_PointCoord - 0.5;
    float dist = length(center);
    
    if (dist > 0.5) {
        discard;
    }
    
    float alpha = 1.0 - smoothstep(0.0, 0.5, dist);
    gl_FragColor = vec4(uColor, alpha);
}
`;

export class FlightLines {
    constructor(earth) {
        this.earth = earth;
        this.lines = [];
        this.program = null;
        this.particleProgram = null;
        this.time = 0;
    }

    init(gl) {
        this.gl = gl;
        this.renderer = this.earth.renderer;
        this.program = this.renderer.createProgram(FLIGHTLINE_VERTEX_SHADER, FLIGHTLINE_FRAGMENT_SHADER);
        this.particleProgram = this.renderer.createProgram(PARTICLE_VERTEX_SHADER, PARTICLE_FRAGMENT_SHADER);
        this.setupUniforms();
    }

    setupUniforms() {
        this.uniforms = {
            modelMatrix: this.gl.getUniformLocation(this.program, 'uModelMatrix'),
            viewMatrix: this.gl.getUniformLocation(this.program, 'uViewMatrix'),
            projectionMatrix: this.gl.getUniformLocation(this.program, 'uProjectionMatrix'),
            color: this.gl.getUniformLocation(this.program, 'uColor')
        };

        this.particleUniforms = {
            modelMatrix: this.gl.getUniformLocation(this.particleProgram, 'uModelMatrix'),
            viewMatrix: this.gl.getUniformLocation(this.particleProgram, 'uViewMatrix'),
            projectionMatrix: this.gl.getUniformLocation(this.particleProgram, 'uProjectionMatrix'),
            color: this.gl.getUniformLocation(this.particleProgram, 'uColor'),
            time: this.gl.getUniformLocation(this.particleProgram, 'uTime'),
            duration: this.gl.getUniformLocation(this.particleProgram, 'uDuration')
        };

        this.attribs = {
            position: this.gl.getAttribLocation(this.program, 'aPosition'),
            alpha: this.gl.getAttribLocation(this.program, 'aAlpha')
        };

        this.particleAttribs = {
            position: this.gl.getAttribLocation(this.particleProgram, 'aPosition'),
            progress: this.gl.getAttribLocation(this.particleProgram, 'aProgress')
        };
    }

    addLine(from, to, options = {}) {
        const startPos = this.earth.latLonToVector3(from.lat, from.lon, this.earth.radius * 1.005);
        const endPos = this.earth.latLonToVector3(to.lat, to.lon, this.earth.radius * 1.005);
        
        const distance = this.distanceBetween(startPos, endPos);
        const height = distance * 0.5 + this.earth.radius * 0.3;
        
        const points = this.createArcPoints(startPos, endPos, height, 32);
        
        this.lines.push({
            from,
            to,
            startPos,
            endPos,
            points,
            color: options.color || [0.2, 0.8, 1],
            duration: options.duration || 2,
            particleCount: options.particleCount || 3
        });
        
        this.updateBuffers();
    }

    distanceBetween(a, b) {
        const dx = a[0] - b[0];
        const dy = a[1] - b[1];
        const dz = a[2] - b[2];
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    createArcPoints(start, end, height, segments) {
        const points = [];
        const mid = [
            (start[0] + end[0]) / 2,
            (start[1] + end[1]) / 2,
            (start[2] + end[2]) / 2
        ];
        
        const len = Math.sqrt(mid[0] * mid[0] + mid[1] * mid[1] + mid[2] * mid[2]);
        const midNormalized = [mid[0] / len, mid[1] / len, mid[2] / len];
        
        const controlPoint = [
            midNormalized[0] * (this.earth.radius + height),
            midNormalized[1] * (this.earth.radius + height),
            midNormalized[2] * (this.earth.radius + height)
        ];

        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            
            const x = this.quadraticBezier(start[0], controlPoint[0], end[0], t);
            const y = this.quadraticBezier(start[1], controlPoint[1], end[1], t);
            const z = this.quadraticBezier(start[2], controlPoint[2], end[2], t);
            
            points.push([x, y, z]);
        }
        
        return points;
    }

    quadraticBezier(p0, p1, p2, t) {
        return Math.pow(1 - t, 2) * p0 + 2 * (1 - t) * t * p1 + Math.pow(t, 2) * p2;
    }

    updateBuffers() {
        const positions = [];
        const alphas = [];
        const particlePositions = [];
        const particleProgresses = [];

        this.lines.forEach(line => {
            line.points.forEach((point, i) => {
                positions.push(...point);
                const alpha = i < line.points.length / 2 
                    ? i / (line.points.length / 2) 
                    : 2 - i / (line.points.length / 2);
                alphas.push(alpha * 0.6);
            });

            for (let p = 0; p < line.particleCount; p++) {
                const idx = Math.floor(Math.random() * line.points.length);
                particlePositions.push(...line.points[idx]);
                particleProgresses.push(p / line.particleCount);
            }
        });

        this.vertexBuffer = this.renderer.createBuffer(new Float32Array(positions));
        this.alphaBuffer = this.renderer.createBuffer(new Float32Array(alphas));
        this.particleBuffer = this.renderer.createBuffer(new Float32Array(particlePositions));
        this.progressBuffer = this.renderer.createBuffer(new Float32Array(particleProgresses));
        this.vertexCount = positions.length / 3;
        this.particleCount = particlePositions.length / 3;
    }

    update(deltaTime) {
        this.time += deltaTime;
    }

    render(gl, projectionMatrix, viewMatrix) {
        if (this.lines.length === 0) return;

        const modelMatrix = new Matrix4().identity();

        gl.useProgram(this.program);
        gl.uniformMatrix4fv(this.uniforms.modelMatrix, false, modelMatrix.elements);
        gl.uniformMatrix4fv(this.uniforms.viewMatrix, false, viewMatrix.elements);
        gl.uniformMatrix4fv(this.uniforms.projectionMatrix, false, projectionMatrix.elements);

        this.lines.forEach(line => {
            gl.uniform3fv(this.uniforms.color, line.color);

            gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
            gl.enableVertexAttribArray(this.attribs.position);
            gl.vertexAttribPointer(this.attribs.position, 3, gl.FLOAT, false, 0, 0);

            gl.bindBuffer(gl.ARRAY_BUFFER, this.alphaBuffer);
            gl.enableVertexAttribArray(this.attribs.alpha);
            gl.vertexAttribPointer(this.attribs.alpha, 1, gl.FLOAT, false, 0, 0);

            gl.drawArrays(gl.LINE_STRIP, 0, line.points.length);
        });

        gl.useProgram(this.particleProgram);
        gl.uniformMatrix4fv(this.particleUniforms.modelMatrix, false, modelMatrix.elements);
        gl.uniformMatrix4fv(this.particleUniforms.viewMatrix, false, viewMatrix.elements);
        gl.uniformMatrix4fv(this.particleUniforms.projectionMatrix, false, projectionMatrix.elements);
        gl.uniform1f(this.particleUniforms.time, this.time);
        gl.uniform1f(this.particleUniforms.duration, 2.0);
        gl.uniform3fv(this.particleUniforms.color, [1, 1, 1]);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuffer);
        gl.enableVertexAttribArray(this.particleAttribs.position);
        gl.vertexAttribPointer(this.particleAttribs.position, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.progressBuffer);
        gl.enableVertexAttribArray(this.particleAttribs.progress);
        gl.vertexAttribPointer(this.particleAttribs.progress, 1, gl.FLOAT, false, 0, 0);

        gl.drawArrays(gl.POINTS, 0, this.particleCount);
    }
}
