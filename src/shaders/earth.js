/**
 * 地球着色器
 */

// 地球顶点着色器
export const earthVertexShader = `
    attribute vec3 a_position;
    attribute vec3 a_normal;
    attribute vec2 a_texCoord;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform mat4 u_normalMatrix;
    
    varying vec3 v_normal;
    varying vec3 v_position;
    varying vec2 v_texCoord;
    varying vec3 v_worldPosition;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_worldPosition = worldPosition.xyz;
        v_position = (u_viewMatrix * worldPosition).xyz;
        v_normal = normalize((u_normalMatrix * vec4(a_normal, 0.0)).xyz);
        v_texCoord = a_texCoord;
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 地球片段着色器
export const earthFragmentShader = `
    precision highp float;
    
    varying vec3 v_normal;
    varying vec3 v_position;
    varying vec2 v_texCoord;
    varying vec3 v_worldPosition;
    
    uniform sampler2D u_earthTexture;
    uniform sampler2D u_normalMap;
    uniform sampler2D u_specularMap;
    uniform sampler2D u_nightTexture;
    
    uniform vec3 u_lightDirection;
    uniform vec3 u_cameraPosition;
    uniform float u_time;
    
    // 光照参数
    uniform vec3 u_ambientLight;
    uniform vec3 u_diffuseLight;
    uniform vec3 u_specularLight;
    uniform float u_shininess;
    
    // 效果开关
    uniform bool u_showAtmosphere;
    uniform float u_atmosphereStrength;
    
    void main() {
        // 基础颜色
        vec4 earthColor = texture2D(u_earthTexture, v_texCoord);
        
        // 法线
        vec3 normal = normalize(v_normal);
        
        // 光照方向
        vec3 lightDir = normalize(u_lightDirection);
        
        // 视线方向
        vec3 viewDir = normalize(u_cameraPosition - v_worldPosition);
        
        // 环境光
        vec3 ambient = u_ambientLight * earthColor.rgb;
        
        // 漫反射
        float diff = max(dot(normal, lightDir), 0.0);
        vec3 diffuse = u_diffuseLight * diff * earthColor.rgb;
        
        // 镜面反射
        vec3 reflectDir = reflect(-lightDir, normal);
        float spec = pow(max(dot(viewDir, reflectDir), 0.0), u_shininess);
        vec3 specular = u_specularLight * spec;
        
        // 夜间灯光效果 - 降低亮度
        float nightFactor = 1.0 - diff;
        nightFactor = smoothstep(0.1, 0.4, nightFactor);
        vec3 nightColor = texture2D(u_nightTexture, v_texCoord).rgb * nightFactor * 0.5;
        
        // 组合颜色并确保值不超过1.0防止过曝
        vec3 finalColor = ambient + diffuse + specular * 0.3 + nightColor;
        finalColor = clamp(finalColor, 0.0, 1.0);
        
        // 大气层效果（边缘光）
        if (u_showAtmosphere) {
            float fresnel = 1.0 - max(dot(normal, viewDir), 0.0);
            fresnel = pow(fresnel, 2.0);
            vec3 atmosphereColor = vec3(0.3, 0.6, 1.0) * fresnel * u_atmosphereStrength;
            finalColor += atmosphereColor;
        }
        
        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

// 大气层顶点着色器
export const atmosphereVertexShader = `
    attribute vec3 a_position;
    attribute vec3 a_normal;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    
    varying vec3 v_normal;
    varying vec3 v_worldPosition;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_worldPosition = worldPosition.xyz;
        v_normal = normalize(a_normal);
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 大气层片段着色器
export const atmosphereFragmentShader = `
    precision highp float;
    
    varying vec3 v_normal;
    varying vec3 v_worldPosition;
    
    uniform vec3 u_cameraPosition;
    uniform float u_atmosphereStrength;
    uniform vec3 u_atmosphereColor;
    
    void main() {
        vec3 viewDir = normalize(u_cameraPosition - v_worldPosition);
        float fresnel = 1.0 - max(dot(normalize(v_normal), viewDir), 0.0);
        // 使用更高的幂次，让光晕更集中在边缘
        fresnel = pow(fresnel, 2.5);
        
        // 大幅降低透明度和颜色强度
        float alpha = fresnel * u_atmosphereStrength * 0.25;
        vec3 color = u_atmosphereColor * fresnel * 0.3;
        
        // 确保颜色不超过合理范围
        color = clamp(color, 0.0, 0.5);
        alpha = clamp(alpha, 0.0, 0.3);
        
        gl_FragColor = vec4(color, alpha);
    }
`;

// 云层顶点着色器
export const cloudVertexShader = `
    attribute vec3 a_position;
    attribute vec2 a_texCoord;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    uniform float u_time;
    uniform float u_rotationSpeed;
    
    varying vec2 v_texCoord;
    varying float v_diffuse;
    
    void main() {
        // 云层旋转
        float angle = u_time * u_rotationSpeed * 0.1;
        float cosA = cos(angle);
        float sinA = sin(angle);
        
        vec3 rotatedPosition = vec3(
            a_position.x * cosA - a_position.z * sinA,
            a_position.y,
            a_position.x * sinA + a_position.z * cosA
        );
        
        vec4 worldPosition = u_modelMatrix * vec4(rotatedPosition, 1.0);
        v_texCoord = a_texCoord;
        
        // 简单的光照
        vec3 normal = normalize(rotatedPosition);
        vec3 lightDir = normalize(vec3(1.0, 0.5, 1.0));
        v_diffuse = max(dot(normal, lightDir), 0.0);
        
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 云层片段着色器
export const cloudFragmentShader = `
    precision highp float;
    
    varying vec2 v_texCoord;
    varying float v_diffuse;
    
    uniform sampler2D u_cloudTexture;
    uniform float u_cloudOpacity;
    
    void main() {
        vec4 cloudColor = texture2D(u_cloudTexture, v_texCoord);
        
        // 调整云层透明度
        float alpha = cloudColor.r * u_cloudOpacity;
        
        // 根据光照调整云层亮度，降低整体亮度
        vec3 color = vec3(1.0) * (0.25 + 0.35 * v_diffuse);
        color = clamp(color, 0.0, 0.7);
        
        gl_FragColor = vec4(color, alpha);
    }
`;

// 地球仪网格线顶点着色器
export const globeVertexShader = `
    attribute vec3 a_position;
    
    uniform mat4 u_modelMatrix;
    uniform mat4 u_viewMatrix;
    uniform mat4 u_projectionMatrix;
    
    varying vec3 v_position;
    
    void main() {
        vec4 worldPosition = u_modelMatrix * vec4(a_position, 1.0);
        v_position = a_position;
        gl_Position = u_projectionMatrix * u_viewMatrix * worldPosition;
    }
`;

// 地球仪网格线片段着色器
export const globeFragmentShader = `
    precision highp float;
    
    varying vec3 v_position;
    
    uniform vec3 u_lineColor;
    uniform float u_lineWidth;
    uniform float u_opacity;
    
    void main() {
        // 将位置转换为球坐标
        vec3 pos = normalize(v_position);
        
        // 计算经纬度
        float lat = asin(pos.y);
        float lon = atan(pos.z, pos.x);
        
        // 定义网格线间隔 (每15度一条线)
        float latGrid = 15.0 * 3.14159265359 / 180.0;
        float lonGrid = 15.0 * 3.14159265359 / 180.0;
        
        // 计算到最近网格线的距离
        float latDist = abs(mod(lat + latGrid / 2.0, latGrid) - latGrid / 2.0);
        float lonDist = abs(mod(lon + lonGrid / 2.0, lonGrid) - lonGrid / 2.0);
        
        // 考虑经度线在极点附近的收缩
        float cosLat = cos(lat);
        lonDist = lonDist * cosLat;
        
        // 线宽阈值
        float threshold = u_lineWidth * 3.14159265359 / 180.0;
        
        // 判断是否在线条上
        float onLine = 0.0;
        if (latDist < threshold || lonDist < threshold) {
            onLine = 1.0;
        }
        
        // 赤道和本初子午线加粗
        float equatorDist = abs(lat);
        float primeMeridianDist = abs(mod(lon + 3.14159265359, 2.0 * 3.14159265359) - 3.14159265359);
        if (equatorDist < threshold * 1.5 || primeMeridianDist * cosLat < threshold * 1.5) {
            onLine = 1.0;
        }
        
        if (onLine < 0.5) {
            discard;
        }
        
        gl_FragColor = vec4(u_lineColor, u_opacity);
    }
`;
