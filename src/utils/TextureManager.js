/**
 * 纹理管理器类
 */
export class TextureManager {
    constructor(gl) {
        this.gl = gl;
        this.textures = new Map();
        this.loadingPromises = new Map();
    }

    /**
     * 加载纹理
     */
    loadTexture(name, url) {
        if (this.textures.has(name)) {
            return Promise.resolve(this.textures.get(name));
        }

        if (this.loadingPromises.has(name)) {
            return this.loadingPromises.get(name);
        }

        const promise = new Promise((resolve, reject) => {
            const texture = this.gl.createTexture();
            const image = new Image();
            
            image.crossOrigin = 'anonymous';
            image.onload = () => {
                this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
                this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, image);
                
                // 生成mipmap
                if (this.isPowerOf2(image.width) && this.isPowerOf2(image.height)) {
                    this.gl.generateMipmap(this.gl.TEXTURE_2D);
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR_MIPMAP_LINEAR);
                } else {
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
                    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
                }
                
                this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
                
                this.textures.set(name, texture);
                this.loadingPromises.delete(name);
                resolve(texture);
            };
            
            image.onerror = () => {
                this.loadingPromises.delete(name);
                reject(new Error(`Failed to load texture: ${url}`));
            };
            
            image.src = url;
        });

        this.loadingPromises.set(name, promise);
        return promise;
    }

    /**
     * 从Canvas创建纹理
     */
    createTextureFromCanvas(name, canvas) {
        const texture = this.gl.createTexture();
        this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
        this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, canvas);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
        this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
        
        this.textures.set(name, texture);
        return texture;
    }

    /**
     * 创建程序化纹理
     */
    createProceduralTexture(name, width, height, generator) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        generator(ctx, width, height);
        
        return this.createTextureFromCanvas(name, canvas);
    }

    /**
     * 创建地球纹理 - 高清晰度大陆轮廓
     */
    createEarthTexture() {
        return this.createProceduralTexture('earth', 2048, 1024, (ctx, width, height) => {
            // 创建深海背景渐变
            const oceanGradient = ctx.createLinearGradient(0, 0, 0, height);
            oceanGradient.addColorStop(0, '#0a1628');
            oceanGradient.addColorStop(0.5, '#0d1f35');
            oceanGradient.addColorStop(1, '#0a1628');
            ctx.fillStyle = oceanGradient;
            ctx.fillRect(0, 0, width, height);
            
            // 添加海洋纹理
            for (let i = 0; i < 200; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const r = Math.random() * 80 + 40;
                const opacity = Math.random() * 0.08 + 0.02;
                
                const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
                gradient.addColorStop(0, `rgba(30, 60, 100, ${opacity})`);
                gradient.addColorStop(1, 'rgba(30, 60, 100, 0)');
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
            
            const drawContinentPath = (points, baseColor, borderColor = null) => {
                ctx.beginPath();
                ctx.moveTo(points[0][0] * width, points[0][1] * height);
                for (let i = 1; i < points.length; i++) {
                    ctx.lineTo(points[i][0] * width, points[i][1] * height);
                }
                ctx.closePath();
                
                // 填充大陆
                ctx.fillStyle = baseColor;
                ctx.fill();
                
                // 绘制清晰边界
                if (borderColor) {
                    ctx.strokeStyle = borderColor;
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }
            };
            
            const northAmerica = [
                [0.05, 0.20], [0.08, 0.12], [0.15, 0.08], [0.22, 0.10],
                [0.28, 0.15], [0.32, 0.22], [0.34, 0.28], [0.35, 0.35],
                [0.33, 0.42], [0.28, 0.45], [0.22, 0.42], [0.18, 0.38],
                [0.12, 0.40], [0.08, 0.35], [0.06, 0.28], [0.05, 0.22]
            ];
            drawContinentPath(northAmerica, '#2d5a3d', '#1a3d2a');
            
            // 南美洲
            const southAmerica = [
                [0.22, 0.48], [0.25, 0.45], [0.30, 0.46], [0.35, 0.50],
                [0.36, 0.58], [0.35, 0.68], [0.33, 0.78], [0.30, 0.85],
                [0.27, 0.82], [0.24, 0.75], [0.22, 0.68], [0.21, 0.60],
                [0.21, 0.52]
            ];
            drawContinentPath(southAmerica, '#3d6a4d', '#2d5a3d');
            
            // 欧洲
            const europe = [
                [0.45, 0.18], [0.48, 0.15], [0.52, 0.16], [0.55, 0.18],
                [0.56, 0.22], [0.55, 0.28], [0.52, 0.32], [0.48, 0.33],
                [0.45, 0.30], [0.44, 0.25], [0.45, 0.20]
            ];
            drawContinentPath(europe, '#4d7a5d', '#3d6a4d');
            
            // 非洲
            const africa = [
                [0.46, 0.32], [0.50, 0.30], [0.55, 0.32], [0.58, 0.38],
                [0.59, 0.45], [0.58, 0.55], [0.56, 0.65], [0.52, 0.70],
                [0.48, 0.68], [0.45, 0.60], [0.44, 0.50], [0.45, 0.40],
                [0.46, 0.35]
            ];
            drawContinentPath(africa, '#5a7a3d', '#4a6a2d');
            
            // 亚洲主体
            const asia = [
                [0.55, 0.15], [0.60, 0.12], [0.70, 0.10], [0.80, 0.12],
                [0.88, 0.18], [0.92, 0.25], [0.90, 0.35], [0.85, 0.42],
                [0.78, 0.45], [0.70, 0.45], [0.62, 0.42], [0.58, 0.35],
                [0.56, 0.28], [0.55, 0.20]
            ];
            drawContinentPath(asia, '#2d6a4d', '#1d5a3d');
            
            // 阿拉伯半岛
            const arabia = [
                [0.58, 0.35], [0.62, 0.33], [0.66, 0.36], [0.68, 0.42],
                [0.65, 0.46], [0.61, 0.45], [0.58, 0.42]
            ];
            drawContinentPath(arabia, '#8b7355', '#7a6244');
            
            // 印度
            const india = [
                [0.66, 0.35], [0.70, 0.34], [0.73, 0.38], [0.72, 0.45],
                [0.68, 0.48], [0.65, 0.46], [0.65, 0.40]
            ];
            drawContinentPath(india, '#4d7a4d', '#3d6a3d');
            
            // 东南亚
            const southeastAsia = [
                [0.72, 0.38], [0.76, 0.36], [0.80, 0.40], [0.82, 0.46],
                [0.78, 0.48], [0.74, 0.46], [0.72, 0.42]
            ];
            drawContinentPath(southeastAsia, '#3d7a5d', '#2d6a4d');
            
            // 澳大利亚
            const australia = [
                [0.78, 0.60], [0.82, 0.58], [0.88, 0.60], [0.90, 0.65],
                [0.88, 0.72], [0.83, 0.75], [0.78, 0.73], [0.76, 0.68],
                [0.77, 0.63]
            ];
            drawContinentPath(australia, '#6a8a5d', '#5a7a4d');
            
            // 格陵兰
            const greenland = [
                [0.32, 0.08], [0.36, 0.06], [0.40, 0.08], [0.42, 0.12],
                [0.40, 0.16], [0.36, 0.18], [0.33, 0.16], [0.32, 0.12]
            ];
            drawContinentPath(greenland, '#e0e8f0', '#c0d0e0');
            
            // 南极洲
            ctx.fillStyle = '#e8f0f8';
            ctx.fillRect(0, height * 0.90, width, height * 0.10);
            
            // 添加清晰的国界线/大陆边缘高亮
            ctx.strokeStyle = 'rgba(100, 180, 255, 0.15)';
            ctx.lineWidth = 1;
            
            // 添加地形细节
            ctx.fillStyle = 'rgba(0, 50, 0, 0.3)';
            for (let i = 0; i < 100; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const r = Math.random() * 10 + 2;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();
            }
            
            // 添加沙漠纹理（撒哈拉等）
            ctx.fillStyle = 'rgba(180, 150, 100, 0.6)';
            ctx.beginPath();
            ctx.ellipse(0.52 * width, 0.40 * height, 0.06 * width, 0.04 * height, 0, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = 'rgba(160, 130, 80, 0.4)';
            ctx.beginPath();
            ctx.ellipse(0.64 * width, 0.39 * height, 0.03 * width, 0.02 * height, 0, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    /**
     * 创建云层纹理
     */
    createCloudTexture() {
        return this.createProceduralTexture('cloud', 2048, 1024, (ctx, width, height) => {
            ctx.clearRect(0, 0, width, height);
            
            // 绘制云层
            for (let i = 0; i < 200; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const w = Math.random() * 100 + 50;
                const h = Math.random() * 30 + 20;
                const opacity = Math.random() * 0.5 + 0.2;
                
                const gradient = ctx.createRadialGradient(x, y, 0, x, y, w);
                gradient.addColorStop(0, `rgba(255, 255, 255, ${opacity})`);
                gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                
                ctx.fillStyle = gradient;
                ctx.beginPath();
                ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    }

    /**
     * 创建夜间灯光纹理
     */
    createNightTexture() {
        return this.createProceduralTexture('night', 2048, 1024, (ctx, width, height) => {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, width, height);
            
            // 添加城市灯光
            ctx.fillStyle = '#ffdd88';
            for (let i = 0; i < 500; i++) {
                const x = Math.random() * width;
                const y = Math.random() * height;
                const size = Math.random() * 3 + 1;
                const opacity = Math.random();
                
                ctx.globalAlpha = opacity;
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        });
    }

    /**
     * 获取纹理
     */
    getTexture(name) {
        return this.textures.get(name);
    }

    /**
     * 绑定纹理
     */
    bindTexture(name, unit = 0) {
        const texture = this.textures.get(name);
        if (texture) {
            this.gl.activeTexture(this.gl.TEXTURE0 + unit);
            this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
            return true;
        }
        return false;
    }

    /**
     * 检查是否为2的幂
     */
    isPowerOf2(value) {
        return (value & (value - 1)) === 0;
    }

    /**
     * 销毁纹理
     */
    destroyTexture(name) {
        const texture = this.textures.get(name);
        if (texture) {
            this.gl.deleteTexture(texture);
            this.textures.delete(name);
        }
    }

    /**
     * 销毁所有纹理
     */
    destroyAll() {
        this.textures.forEach(texture => {
            this.gl.deleteTexture(texture);
        });
        this.textures.clear();
        this.loadingPromises.clear();
    }
}
