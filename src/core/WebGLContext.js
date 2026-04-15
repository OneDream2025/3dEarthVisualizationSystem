/**
 * WebGL上下文管理类
 */
export class WebGLContext {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = null;
        this.init();
    }

    /**
     * 初始化WebGL上下文
     */
    init() {
        // 尝试获取WebGL2上下文，如果不支持则回退到WebGL1
        this.gl = this.canvas.getContext('webgl2', {
            antialias: true,
            alpha: false,
            premultipliedAlpha: false,
            preserveDrawingBuffer: false,
            depth: true,
            stencil: false
        });

        if (!this.gl) {
            this.gl = this.canvas.getContext('webgl', {
                antialias: true,
                alpha: false,
                premultipliedAlpha: false,
                preserveDrawingBuffer: false,
                depth: true,
                stencil: false
            }) || this.canvas.getContext('experimental-webgl');
        }

        if (!this.gl) {
            throw new Error('WebGL not supported');
        }

        // 配置WebGL - 正确的渲染状态初始化
        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.depthFunc(this.gl.LEQUAL);
        this.gl.depthMask(true);
        this.gl.enable(this.gl.CULL_FACE);
        this.gl.cullFace(this.gl.BACK);
        this.gl.frontFace(this.gl.CCW);
        this.gl.clearColor(0.03, 0.05, 0.1, 1.0);
        this.gl.clearDepth(1.0);

        // 默认禁用混合，只在渲染半透明物体时临时启用
        this.gl.disable(this.gl.BLEND);
        
        // 多边形偏移 - 用于解决z-fighting问题
        this.gl.enable(this.gl.POLYGON_OFFSET_FILL);
        this.gl.polygonOffset(2.0, 4.0);
    }

    /**
     * 调整画布大小
     */
    resize() {
        const displayWidth = this.canvas.clientWidth;
        const displayHeight = this.canvas.clientHeight;

        if (this.canvas.width !== displayWidth || this.canvas.height !== displayHeight) {
            this.canvas.width = displayWidth;
            this.canvas.height = displayHeight;
            this.gl.viewport(0, 0, displayWidth, displayHeight);
            return true;
        }
        return false;
    }

    /**
     * 获取WebGL上下文
     */
    getContext() {
        return this.gl;
    }

    /**
     * 获取画布尺寸
     */
    getSize() {
        return {
            width: this.canvas.width,
            height: this.canvas.height
        };
    }

    /**
     * 获取宽高比
     */
    getAspectRatio() {
        return this.canvas.width / this.canvas.height;
    }

    /**
     * 清除画布
     */
    clear() {
        this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    }

    /**
     * 检查扩展支持
     */
    getExtension(name) {
        return this.gl.getExtension(name);
    }
}
