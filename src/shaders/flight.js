/**
 * 飞线着色器
 */

// 飞线顶点着色器
export const flightVertexShader = `
    attribute vec3 a_position;
    attribute float a_progress;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform float u_time;
    
    varying float v_progress;
    varying float v_intensity;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_progress = a_progress;
        
        // 计算强度（用于发光效果）
        float pulse = sin(a_progress * 20.0 - u_time * 8.0) * 0.5 + 0.5;
        v_intensity = pulse;
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 飞线片段着色器
export const flightFragmentShader = `
    precision highp float;
    
    varying float v_progress;
    varying float v_intensity;
    
    uniform vec3 u_startColor;
    uniform vec3 u_endColor;
    uniform float u_time;
    uniform float u_progress;
    
    void main() {
        // 渐变色
        vec3 color = mix(u_startColor, u_endColor, v_progress);
        
        // 流动效果
        float flow = sin(v_progress * 15.0 - u_time * 6.0) * 0.5 + 0.5;
        color = mix(color, vec3(1.0), flow * 0.4);
        
        // 根据进度显示
        float alpha = 0.0;
        if (v_progress < u_progress) {
            alpha = 1.0 - smoothstep(u_progress - 0.2, u_progress, v_progress);
            alpha *= (0.6 + flow * 0.4);
        }
        
        // 头部高亮
        float headGlow = 1.0 - smoothstep(u_progress - 0.05, u_progress, v_progress);
        headGlow = max(0.0, headGlow);
        color = mix(color, vec3(1.0), headGlow * 0.8);
        alpha = max(alpha, headGlow);
        
        gl_FragColor = vec4(color, alpha);
    }
`;

// 飞线粒子顶点着色器
export const flightParticleVertexShader = `
    attribute vec3 a_position;
    attribute float a_size;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform float u_time;
    
    varying float v_size;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_size = a_size;
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
        gl_PointSize = a_size * (1000.0 / gl_Position.w);
    }
`;

// 飞线粒子片段着色器
export const flightParticleFragmentShader = `
    precision highp float;
    
    varying float v_size;
    
    uniform vec3 u_color;
    uniform float u_time;
    
    void main() {
        // 圆形粒子
        vec2 coord = gl_PointCoord - vec2(0.5);
        float dist = length(coord);
        
        if (dist > 0.5) {
            discard;
        }
        
        // 发光效果
        float glow = 1.0 - smoothstep(0.0, 0.5, dist);
        vec3 color = mix(u_color, vec3(1.0), glow * 0.5);
        
        gl_FragColor = vec4(color, glow);
    }
`;
