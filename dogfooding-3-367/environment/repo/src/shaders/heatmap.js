/**
 * 热力图着色器
 */

// 热力图顶点着色器
export const heatmapVertexShader = `
    attribute vec3 a_position;
    attribute float a_intensity;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    
    varying float v_intensity;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_intensity = a_intensity;
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 热力图片段着色器
export const heatmapFragmentShader = `
    precision highp float;
    
    varying float v_intensity;
    
    uniform float u_maxIntensity;
    uniform float u_opacity;
    
    // 热力图颜色渐变 - 使用mix实现
    vec3 getHeatmapColor(float intensity) {
        float t = clamp(intensity / u_maxIntensity, 0.0, 1.0);
        
        // 蓝 -> 青 -> 绿 -> 黄 -> 红
        vec3 color1 = vec3(0.0, 0.0, 1.0);  // 蓝
        vec3 color2 = vec3(0.0, 1.0, 1.0);  // 青
        vec3 color3 = vec3(0.0, 1.0, 0.0);  // 绿
        vec3 color4 = vec3(1.0, 1.0, 0.0);  // 黄
        vec3 color5 = vec3(1.0, 0.0, 0.0);  // 红
        
        vec3 result;
        if (t < 0.25) {
            result = mix(color1, color2, t * 4.0);
        } else if (t < 0.5) {
            result = mix(color2, color3, (t - 0.25) * 4.0);
        } else if (t < 0.75) {
            result = mix(color3, color4, (t - 0.5) * 4.0);
        } else {
            result = mix(color4, color5, (t - 0.75) * 4.0);
        }
        
        return result;
    }
    
    void main() {
        vec3 color = getHeatmapColor(v_intensity);
        float alpha = smoothstep(0.0, u_maxIntensity, v_intensity) * u_opacity;
        
        gl_FragColor = vec4(color, alpha);
    }
`;

// 区域着色顶点着色器
export const regionVertexShader = `
    attribute vec3 a_position;
    attribute vec3 a_color;
    attribute vec3 a_normal;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    
    varying vec3 v_color;
    varying vec3 v_normal;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_color = a_color;
        v_normal = a_normal;
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 区域着色片段着色器
export const regionFragmentShader = `
    precision highp float;
    
    varying vec3 v_color;
    varying vec3 v_normal;
    
    uniform float u_opacity;
    uniform vec3 u_lightDirection;
    
    void main() {
        // 简单的光照
        vec3 normal = normalize(v_normal);
        float diff = max(dot(normal, normalize(u_lightDirection)), 0.0);
        
        vec3 finalColor = v_color * (0.3 + 0.7 * diff);
        
        gl_FragColor = vec4(finalColor, u_opacity);
    }
`;
