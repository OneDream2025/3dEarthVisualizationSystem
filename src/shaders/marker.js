/**
 * 标记点着色器
 */

// 标记点顶点着色器
export const markerVertexShader = `
    attribute vec2 a_position;
    attribute vec2 a_texCoord;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform vec3 u_cameraPosition;
    uniform float u_billboardScale;
    uniform vec3 u_markerPosition;
    uniform float u_markerSize;
    uniform vec3 u_markerColor;
    
    varying vec2 v_texCoord;
    varying vec3 v_color;
    varying float v_distance;
    
    void main() {
        vec3 worldPosition = u_markerPosition;
        
        // Billboard效果：标记点始终面向相机
        vec3 toCamera = normalize(u_cameraPosition - worldPosition);
        vec3 up = vec3(0.0, 1.0, 0.0);
        vec3 right = normalize(cross(up, toCamera));
        up = cross(toCamera, right);
        
        // 根据纹理坐标偏移顶点位置
        vec2 offset = (a_texCoord - vec2(0.5)) * u_markerSize * u_billboardScale;
        vec3 finalPosition = worldPosition + right * offset.x + up * offset.y;
        
        v_texCoord = a_texCoord;
        v_color = u_markerColor;
        v_distance = length(u_cameraPosition - worldPosition);
        
        gl_Position = u_projectionMatrix * u_viewMatrix * vec4(finalPosition, 1.0);
    }
`;

// 标记点片段着色器
export const markerFragmentShader = `
    precision highp float;
    
    varying vec2 v_texCoord;
    varying vec3 v_color;
    varying float v_distance;
    
    uniform float u_time;
    uniform bool u_selected;
    
    void main() {
        // 计算到中心的距离
        vec2 center = vec2(0.5, 0.5);
        float dist = length(v_texCoord - center);
        
        // 圆形标记点
        float radius = 0.4;
        float glowRadius = 0.5;
        
        // 脉冲效果
        float pulse = sin(u_time * 3.0) * 0.1 + 1.0;
        
        if (dist > glowRadius * pulse) {
            discard;
        }
        
        // 颜色混合
        vec3 finalColor = v_color;
        float alpha = 1.0;
        
        if (dist > radius) {
            // 外发光
            float glow = 1.0 - smoothstep(radius, glowRadius * pulse, dist);
            finalColor = mix(finalColor, vec3(1.0), glow * 0.5);
            alpha = glow;
        } else {
            // 内部高光
            float highlight = 1.0 - smoothstep(0.0, radius, dist);
            finalColor = mix(finalColor * 0.8, vec3(1.0), highlight * 0.3);
        }
        
        // 选中效果
        if (u_selected) {
            finalColor = mix(finalColor, vec3(1.0, 1.0, 0.0), 0.3);
            alpha = 1.0;
        }
        
        // 距离衰减
        float distanceFade = 1.0 / (1.0 + v_distance * 0.001);
        alpha *= distanceFade;
        
        gl_FragColor = vec4(finalColor, alpha);
    }
`;

// 标记点连线顶点着色器
export const markerLineVertexShader = `
    attribute vec3 a_position;
    attribute float a_progress;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform float u_time;
    uniform float u_animationProgress;
    
    varying float v_progress;
    varying float v_alpha;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        
        v_progress = a_progress;
        
        // 根据动画进度显示
        float animThreshold = u_animationProgress * 1.2;
        v_alpha = smoothstep(a_progress - 0.1, a_progress, animThreshold);
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 标记点连线片段着色器
export const markerLineFragmentShader = `
    precision highp float;
    
    varying float v_progress;
    varying float v_alpha;
    
    uniform vec3 u_color;
    uniform float u_time;
    
    void main() {
        // 流动效果
        float flow = sin(v_progress * 10.0 - u_time * 5.0) * 0.5 + 0.5;
        vec3 color = mix(u_color, vec3(1.0), flow * 0.3);
        
        float alpha = v_alpha * (0.5 + flow * 0.5);
        
        gl_FragColor = vec4(color, alpha);
    }
`;
