import { Matrix4 } from '../utils/Matrix4.js';
import { EventEmitter } from '../utils/EventEmitter.js';

const MARKER_VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec4 aColor;

uniform mat4 uModelMatrix;
uniform mat4 uViewMatrix;
uniform mat4 uProjectionMatrix;

varying vec4 vColor;

void main() {
    vColor = aColor;
    vec4 worldPos = uModelMatrix * vec4(aPosition, 1.0);
    gl_Position = uProjectionMatrix * uViewMatrix * worldPos;
}
`;

const MARKER_FRAGMENT_SHADER = `
precision mediump float;
varying vec4 vColor;
void main() {
    gl_FragColor = vColor;
}
`;

export class MarkerSystem extends EventEmitter {
    constructor(earth) {
        super();
        this.earth = earth;
        this.markers = [];
        this.program = null;
        this.initialized = false;
    }

    init(gl) {
        this.gl = gl;
        this.renderer = this.earth.renderer;
        this.program = this.renderer.createProgram(MARKER_VERTEX_SHADER, MARKER_FRAGMENT_SHADER);
        
        if (!this.program) {
            console.error('FAILED to create Marker program!');
            return;
        }
        
        this.setupUniforms();
        this.initialized = true;
        console.log('MarkerSystem initialized');
    }

    setupUniforms() {
        this.uniforms = {
            modelMatrix: this.gl.getUniformLocation(this.program, 'uModelMatrix'),
            viewMatrix: this.gl.getUniformLocation(this.program, 'uViewMatrix'),
            projectionMatrix: this.gl.getUniformLocation(this.program, 'uProjectionMatrix')
        };

        this.attribs = {
            position: this.gl.getAttribLocation(this.program, 'aPosition'),
            color: this.gl.getAttribLocation(this.program, 'aColor')
        };
    }

    addMarker(marker) {
        const pos = this.earth.latLonToVector3(marker.lat, marker.lon, this.earth.radius * 1.03);
        this.markers.push({
            ...marker,
            worldPosition: pos,
            color: marker.color || [1, 0.4, 0.4, 1]
        });
        this.updateBuffers();
    }

    updateBuffers() {
        const positions = [];
        const colors = [];

        this.markers.forEach(marker => {
            const scale = 0.05;
            const cx = marker.worldPosition[0];
            const cy = marker.worldPosition[1];
            const cz = marker.worldPosition[2];
            const s = scale;
            
            const pyramid = [
                [cx, cy + s, cz],
                [cx - s * 0.7, cy - s, cz - s * 0.7],
                [cx + s * 0.7, cy - s, cz - s * 0.7],
                [cx, cy + s, cz],
                [cx + s * 0.7, cy - s, cz - s * 0.7],
                [cx + s * 0.7, cy - s, cz + s * 0.7],
                [cx, cy + s, cz],
                [cx + s * 0.7, cy - s, cz + s * 0.7],
                [cx - s * 0.7, cy - s, cz + s * 0.7],
                [cx, cy + s, cz],
                [cx - s * 0.7, cy - s, cz + s * 0.7],
                [cx - s * 0.7, cy - s, cz - s * 0.7]
            ];
            
            pyramid.forEach(p => positions.push(...p));
            for (let i = 0; i < 12; i++) {
                colors.push(...marker.color);
            }
        });

        this.vertexBuffer = this.renderer.createBuffer(new Float32Array(positions));
        this.colorBuffer = this.renderer.createBuffer(new Float32Array(colors));
        this.vertexCount = positions.length / 3;
        console.log('Markers updated:', this.markers.length, 'markers,', this.vertexCount, 'vertices');
    }

    update(deltaTime) {
    }

    render(gl, projectionMatrix, viewMatrix) {
        if (!this.initialized || this.markers.length === 0) return;

        gl.useProgram(this.program);
        
        const modelMatrix = new Matrix4().identity();
        
        gl.uniformMatrix4fv(this.uniforms.modelMatrix, false, modelMatrix.elements);
        gl.uniformMatrix4fv(this.uniforms.viewMatrix, false, viewMatrix.elements);
        gl.uniformMatrix4fv(this.uniforms.projectionMatrix, false, projectionMatrix.elements);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vertexBuffer);
        gl.enableVertexAttribArray(this.attribs.position);
        gl.vertexAttribPointer(this.attribs.position, 3, gl.FLOAT, false, 0, 0);
        
        gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
        gl.enableVertexAttribArray(this.attribs.color);
        gl.vertexAttribPointer(this.attribs.color, 4, gl.FLOAT, false, 0, 0);
        
        gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);
    }
}
