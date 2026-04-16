export const EarthVertexShader = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec2 aTexCoord;
    
    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    
    varying vec3 vNormal;
    varying vec2 vTexCoord;
    varying vec3 vPosition;
    
    void main() {
        vec4 worldPosition = uModelMatrix * vec4(aPosition, 1.0);
        vPosition = worldPosition.xyz;
        vNormal = mat3(uModelMatrix) * aNormal;
        vTexCoord = aTexCoord;
        
        gl_Position = uProjectionMatrix * uViewMatrix * worldPosition;
    }
`;

export const EarthFragmentShader = `
    precision highp float;
    
    uniform sampler2D uEarthTexture;
    uniform sampler2D uNightTexture;
    uniform vec3 uLightDirection;
    uniform float uTime;
    
    varying vec3 vNormal;
    varying vec2 vTexCoord;
    varying vec3 vPosition;
    
    void main() {
        vec3 normal = normalize(vNormal);
        vec3 lightDir = normalize(uLightDirection);
        
        float diffuse = max(dot(normal, lightDir), 0.0);
        float ambient = 0.1;
        
        vec3 dayColor = texture2D(uEarthTexture, vTexCoord).rgb;
        vec3 nightColor = texture2D(uNightTexture, vTexCoord).rgb;
        
        vec3 color = mix(nightColor, dayColor, diffuse);
        color = color * (ambient + diffuse * 0.9);
        
        gl_FragColor = vec4(color, 1.0);
    }
`;

export const AtmosphereVertexShader = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    
    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
        vec4 worldPosition = uModelMatrix * vec4(aPosition, 1.0);
        vPosition = worldPosition.xyz;
        vNormal = mat3(uModelMatrix) * aNormal;
        
        gl_Position = uProjectionMatrix * uViewMatrix * worldPosition;
    }
`;

export const AtmosphereFragmentShader = `
    precision highp float;
    
    uniform vec3 uLightDirection;
    uniform vec3 uCameraPosition;
    uniform vec3 uAtmosphereColor;
    
    varying vec3 vNormal;
    varying vec3 vPosition;
    
    void main() {
        vec3 normal = normalize(vNormal);
        vec3 viewDir = normalize(uCameraPosition - vPosition);
        vec3 lightDir = normalize(uLightDirection);
        
        float rim = 1.0 - max(dot(viewDir, normal), 0.0);
        rim = pow(rim, 3.0);
        
        float sunFacing = max(dot(normal, lightDir), 0.0);
        
        float intensity = rim * (0.5 + sunFacing * 0.5);
        
        vec3 color = uAtmosphereColor * intensity;
        
        gl_FragColor = vec4(color, intensity * 0.6);
    }
`;

export const CloudsVertexShader = `
    attribute vec3 aPosition;
    attribute vec2 aTexCoord;
    
    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    
    varying vec2 vTexCoord;
    varying vec3 vPosition;
    
    void main() {
        vec4 worldPosition = uModelMatrix * vec4(aPosition, 1.0);
        vPosition = worldPosition.xyz;
        vTexCoord = aTexCoord;
        
        gl_Position = uProjectionMatrix * uViewMatrix * worldPosition;
    }
`;

export const CloudsFragmentShader = `
    precision highp float;
    
    uniform sampler2D uCloudTexture;
    uniform vec3 uLightDirection;
    uniform float uTime;
    
    varying vec2 vTexCoord;
    varying vec3 vPosition;
    
    void main() {
        vec2 uv = vTexCoord;
        uv.x += uTime * 0.001;
        
        float cloud = texture2D(uCloudTexture, uv).r;
        
        vec3 lightDir = normalize(uLightDirection);
        float light = 0.5 + 0.5 * dot(normalize(vPosition), lightDir);
        
        vec3 color = vec3(1.0) * light;
        
        gl_FragColor = vec4(color, cloud * 0.4);
    }
`;

export const MarkerVertexShader = `
    attribute vec3 aPosition;
    attribute vec3 aOffset;
    attribute vec4 aColor;
    attribute float aSize;
    
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform vec3 uCameraPosition;
    uniform vec3 uCameraRight;
    uniform vec3 uCameraUp;
    
    varying vec4 vColor;
    
    void main() {
        vColor = aColor;
        
        vec3 worldPos = aPosition + aOffset.x * uCameraRight + aOffset.y * uCameraUp;
        
        vec4 viewPos = uViewMatrix * vec4(worldPos, 1.0);
        gl_Position = uProjectionMatrix * viewPos;
        gl_PointSize = aSize * (300.0 / length(viewPos.xyz));
    }
`;

export const MarkerFragmentShader = `
    precision highp float;
    
    varying vec4 vColor;
    
    void main() {
        vec2 center = gl_PointCoord - vec2(0.5);
        float dist = length(center);
        
        if (dist > 0.5) discard;
        
        float alpha = 1.0 - smoothstep(0.3, 0.5, dist);
        
        vec3 color = vColor.rgb;
        float glow = exp(-dist * 4.0) * 0.5;
        color += glow;
        
        gl_FragColor = vec4(color, alpha * vColor.a);
    }
`;

export const FlyLineVertexShader = `
    attribute vec3 aPosition;
    attribute float aProgress;
    attribute float aSide;
    
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uTrailLength;
    
    varying float vProgress;
    varying float vAlpha;
    
    void main() {
        vProgress = aProgress;
        
        float animProgress = mod(uTime * uSpeed + aProgress, 1.0);
        float trailStart = animProgress;
        float trailEnd = animProgress - uTrailLength;
        
        if (aProgress > trailStart || aProgress < trailEnd) {
            vAlpha = 0.0;
        } else {
            float t = (aProgress - trailEnd) / uTrailLength;
            vAlpha = t;
        }
        
        gl_Position = uProjectionMatrix * uViewMatrix * vec4(aPosition, 1.0);
    }
`;

export const FlyLineFragmentShader = `
    precision highp float;
    
    uniform vec3 uColor;
    
    varying float vProgress;
    varying float vAlpha;
    
    void main() {
        if (vAlpha < 0.01) discard;
        
        vec3 color = uColor;
        color += vec3(0.3) * (1.0 - vProgress);
        
        gl_FragColor = vec4(color, vAlpha);
    }
`;

export const ParticleVertexShader = `
    attribute vec3 aPosition;
    attribute float aProgress;
    attribute vec3 aStartPos;
    attribute vec3 aEndPos;
    attribute float aHeight;
    
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    uniform float uTime;
    uniform float uSpeed;
    
    varying float vProgress;
    
    vec3 bezierPoint(vec3 p0, vec3 p1, vec3 p2, float t) {
        float oneMinusT = 1.0 - t;
        return oneMinusT * oneMinusT * p0 + 2.0 * oneMinusT * t * p1 + t * t * p2;
    }
    
    void main() {
        float t = mod(uTime * uSpeed + aProgress, 1.0);
        vProgress = t;
        
        vec3 midPoint = mix(aStartPos, aEndPos, 0.5);
        midPoint = normalize(midPoint) * (length(midPoint) + aHeight);
        
        vec3 pos = bezierPoint(aStartPos, midPoint, aEndPos, t);
        
        gl_Position = uProjectionMatrix * uViewMatrix * vec4(pos, 1.0);
        gl_PointSize = 4.0 * (1.0 - abs(t - 0.5) * 2.0);
    }
`;

export const ParticleFragmentShader = `
    precision highp float;
    
    uniform vec3 uColor;
    
    varying float vProgress;
    
    void main() {
        vec2 center = gl_PointCoord - vec2(0.5);
        float dist = length(center);
        
        if (dist > 0.5) discard;
        
        float alpha = 1.0 - dist * 2.0;
        alpha *= sin(vProgress * 3.14159);
        
        vec3 color = uColor;
        
        gl_FragColor = vec4(color, alpha);
    }
`;

export const HeatmapVertexShader = `
    attribute vec3 aPosition;
    attribute vec2 aTexCoord;
    
    uniform mat4 uModelMatrix;
    uniform mat4 uViewMatrix;
    uniform mat4 uProjectionMatrix;
    
    varying vec2 vTexCoord;
    varying vec3 vPosition;
    
    void main() {
        vec4 worldPosition = uModelMatrix * vec4(aPosition, 1.0);
        vPosition = worldPosition.xyz;
        vTexCoord = aTexCoord;
        
        gl_Position = uProjectionMatrix * uViewMatrix * worldPosition;
    }
`;

export const HeatmapFragmentShader = `
    precision highp float;
    
    uniform sampler2D uHeatmapTexture;
    uniform float uOpacity;
    
    varying vec2 vTexCoord;
    varying vec3 vPosition;
    
    void main() {
        float heat = texture2D(uHeatmapTexture, vTexCoord).r;
        
        vec3 coldColor = vec3(0.0, 0.5, 1.0);
        vec3 warmColor = vec3(1.0, 1.0, 0.0);
        vec3 hotColor = vec3(1.0, 0.0, 0.0);
        
        vec3 color;
        if (heat < 0.5) {
            color = mix(coldColor, warmColor, heat * 2.0);
        } else {
            color = mix(warmColor, hotColor, (heat - 0.5) * 2.0);
        }
        
        gl_FragColor = vec4(color, heat * uOpacity);
    }
`;
