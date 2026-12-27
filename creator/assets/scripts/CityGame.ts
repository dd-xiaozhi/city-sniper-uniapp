import { _decorator, AudioClip, AudioSource, Component, EventTouch, Game, game, input,
    ImageAsset, Input, Node, resources, Sprite, SpriteFrame, sys, Texture2D, UITransform, view } from 'cc'
import { mount } from './game/controller.js'
import { createStage } from './game3d/stage.js'
import { createSound } from './audio.js'
import { drawHome } from './home.js'
import { platformAds } from './ads.js'

interface MiniHost {
    getWindowInfo?(): { screenHeight: number }
    getSystemInfoSync?(): { screenHeight: number }
    getMenuButtonBoundingClientRect?(): { bottom: number }
}
declare const wx: MiniHost
declare const tt: MiniHost

function topInset(height: number, safeTop: number) {
    const wechat = sys.platform === 'WECHAT_GAME'
    if (!wechat && sys.platform !== 'BYTEDANCE_MINI_GAME') return safeTop
    let scale = 1
    try {
        const host = wechat ? wx : tt
        const info = host.getWindowInfo?.() ?? host.getSystemInfoSync?.()
        if (info?.screenHeight > 0) {
            scale = height / info.screenHeight
            const bottom = host.getMenuButtonBoundingClientRect?.()?.bottom
            if (bottom > 0 && bottom < info.screenHeight) return Math.max(safeTop, bottom * scale)
        }
    } catch { /* 部分宿主不提供胶囊坐标。 */ }
    return safeTop + 44 * scale
}

// 小游戏平台由 Creator 的适配层提供离屏画布，主画布始终由引擎持有。
function layer(parent: Node, name: string) {
    const canvas = document.createElement('canvas')
    const node = new Node(name)
    node.layer = parent.layer
    parent.addChild(node)
    const transform = node.addComponent(UITransform)
    const sprite = node.addComponent(Sprite)
    sprite.sizeMode = Sprite.SizeMode.CUSTOM
    const texture = new Texture2D()
    const frame = new SpriteFrame()
    return {
        canvas, node,
        upload(width: number, height: number) {
            if (texture.width !== canvas.width || texture.height !== canvas.height || !sprite.spriteFrame) {
                texture.reset({ width: canvas.width, height: canvas.height })
                frame.texture = texture
                sprite.spriteFrame = frame
                transform.setContentSize(width, height)
            }
            texture.uploadData(canvas)
        },
        destroy() {
            sprite.spriteFrame = null
            frame.destroy()
            texture.destroy()
        },
    }
}

@_decorator.ccclass('CityGame')
export class CityGame extends Component {
    private city: ReturnType<typeof layer>
    private hud: ReturnType<typeof layer>
    private session: ReturnType<typeof mount> | null = null
    private clips = new Map<string, AudioClip>()
    private width = 0
    private height = 0
    private insets = { top: 0, bottom: 0 }
    private pointer: number | null = null
    private hidden = false
    private mini = sys.platform === 'WECHAT_GAME' || sys.platform === 'BYTEDANCE_MINI_GAME'
    private spatial = this.mini
    private images = new Map<string, ImageAsset>()
    private hit: ReturnType<typeof drawHome>
    private pressed = ''
    private notice = ''
    private elapsed = 0
    private frame = -1

    onLoad() {
        this.city = layer(this.node, 'City')
        this.city.node.active = false
        this.hud = layer(this.node, 'Street')
        this.resize()
        input.on(Input.EventType.TOUCH_START, this.down, this)
        input.on(Input.EventType.TOUCH_MOVE, this.move, this)
        input.on(Input.EventType.TOUCH_END, this.up, this)
        input.on(Input.EventType.TOUCH_CANCEL, this.cancel, this)
        game.on(Game.EVENT_HIDE, this.hide, this)
        game.on(Game.EVENT_SHOW, this.show, this)
        view.on('canvas-resize', this.resize, this)
        resources.loadDir('title', ImageAsset, error => {
            if (error) console.warn('主页素材加载失败', error)
            // 发布构建的 ImageAsset.name 可能为空，按资源路径取回。
            for (const name of ['logo', 'film0', 'film1', 'film2', 'film3', 'film4', 'film5']) {
                const image = resources.get('title/' + name, ImageAsset)
                if (image) this.images.set(name, image)
            }
            if (!this.isValid || this.session) return this.releaseHome()
            this.paintHome()
        })
        resources.loadDir('sfx', AudioClip, (error, clips) => {
            if (!this.isValid) return
            if (error) console.warn('音频加载失败，继续静音游戏', error)
            for (const clip of clips || []) this.clips.set('/static/sfx/' + clip.name + '.mp3', clip)
        })
    }

    private paintHome() {
        const canvas = this.hud.canvas
        const h = 400 * this.height / this.width
        const ctx = canvas.getContext('2d')
        ctx.setTransform(canvas.width / 400, 0, 0, canvas.height / h, 0, 0)
        ctx.fillStyle = '#204963'
        ctx.fillRect(0, 0, 400, h)
        // 每张图集按行存放 4 × 3 帧，避开小游戏原生视频层遮挡按钮。
        this.frame = Math.floor(this.elapsed * 12) % 72
        const film = this.images.get('film' + Math.floor(this.frame / 12))
        if (film) {
            const scale = Math.max(400 / 240, h / 432)
            ctx.drawImage(film.data as HTMLImageElement, this.frame % 4 * 240, Math.floor(this.frame % 12 / 4) * 432,
                240, 432, 200 - 120 * scale, h / 2 - 216 * scale, 240 * scale, 432 * scale)
        }
        this.hit = drawHome(ctx, h, this.insets.bottom * 400 / this.width, !this.mini,
            this.spatial, this.notice, this.images.get('logo')?.data)
        this.hud.upload(this.width, this.height)
    }

    private homeAction(action: string) {
        this.notice = ''
        if (action === 'start') {
            if (this.open(this.spatial)) {
                this.releaseHome()
                return
            }
            this.notice = '当前设备无法开启三维模式'
        } else if (action === 'classic' || action === 'spatial') {
            this.spatial = action === 'spatial'
        } else this.notice = '暂未开放'
        this.paintHome()
    }

    private releaseHome() {
        this.images.forEach((_, name) => resources.release('title/' + name, ImageAsset))
        this.images.clear()
    }

    private open(spatial: boolean) {
        let stage: ReturnType<typeof createStage> | undefined
        if (spatial) {
            try { stage = createStage(this.city.canvas, document.createElement('canvas')) }
            catch (e) { console.warn('三维画布不可用', e); return false }
        }
        this.cancel()
        this.session?.destroy()
        this.city.node.active = spatial
        const prefix = spatial ? 'creator.webgl.' : 'creator.canvas.'
        const store = {
            read: (key: string) => sys.localStorage.getItem(prefix + key),
            write: (key: string, value: string) => {
                sys.localStorage.setItem(prefix + key, value)
                if (sys.localStorage.getItem(prefix + key) !== value) throw Error('本地进度未保存')
            },
        }
        const ads = platformAds(sys.platform, sys.platform === 'WECHAT_GAME' ? wx : sys.platform === 'BYTEDANCE_MINI_GAME' ? tt : undefined)
        const sound = createSound(() => {
            const track = this.node.addComponent(AudioSource)
            track.playOnAwake = false
            return track
        }, (src: string) => this.clips.get(src))
        const present = () => {
            if (stage) this.city.upload(this.width, this.height)
            this.hud.upload(this.width, this.height)
        }
        this.session = mount(this.hud.canvas, this.width, this.height, view.getScaleX(), this.insets,
            ads, store, stage, sound, present, this.mini ? undefined : () => this.open(!spatial), this.hidden)
        return !!this.session
    }

    private resize() {
        const size = view.getVisibleSize()
        const safe = sys.getSafeAreaRect(false)
        this.width = Math.min(size.width, size.height * 0.6)
        this.height = size.height
        this.insets.top = topInset(size.height, Math.max(0, size.height - safe.yMax))
        this.insets.bottom = Math.max(0, safe.y)
        this.cancel()
        if (this.session) this.session.resize(this.width, this.height)
        else {
            // 与关卡的 HUD 同分辨率，避免小游戏切换时重置已绑定的纹理。
            const ratio = Math.min(view.getScaleX() || 1, 2)
            this.hud.canvas.width = Math.round(this.width * ratio)
            this.hud.canvas.height = Math.round(this.height * ratio)
            this.paintHome()
        }
    }

    private point(event: EventTouch) {
        const point = event.getUILocation()
        return { x: point.x - (view.getVisibleSize().width - this.width) / 2, y: this.height - point.y }
    }

    private down(event: EventTouch) {
        if (this.pointer !== null || this.hidden) return
        const { x, y } = this.point(event)
        if (x < 0 || x > this.width) return
        this.pointer = event.getID()
        if (this.session) this.session.down(x, y)
        else this.pressed = this.hit(x * 400 / this.width, y * 400 / this.width)
    }
    private move(event: EventTouch) {
        if (this.pointer !== event.getID()) return
        const { x, y } = this.point(event)
        this.session?.move(x, y)
    }
    private up(event: EventTouch) {
        if (this.pointer !== event.getID()) return
        this.pointer = null
        const { x, y } = this.point(event)
        if (this.session) this.session.up(x, y)
        else if (this.pressed && this.pressed === this.hit(x * 400 / this.width, y * 400 / this.width))
            this.homeAction(this.pressed)
    }
    private cancel() {
        this.pointer = null
        this.pressed = ''
        this.session?.cancel()
    }
    private hide() {
        this.hidden = true
        this.cancel()
        this.session?.hide()
    }
    private show() {
        this.hidden = false
        this.session?.show()
    }
    update(dt: number) {
        if (this.session) this.session.update()
        else if (!this.hidden) {
            this.elapsed += dt
            if (this.frame !== Math.floor(this.elapsed * 12) % 72) this.paintHome()
        }
    }

    onDestroy() {
        this.releaseHome()
        input.off(Input.EventType.TOUCH_START, this.down, this)
        input.off(Input.EventType.TOUCH_MOVE, this.move, this)
        input.off(Input.EventType.TOUCH_END, this.up, this)
        input.off(Input.EventType.TOUCH_CANCEL, this.cancel, this)
        game.off(Game.EVENT_HIDE, this.hide, this)
        game.off(Game.EVENT_SHOW, this.show, this)
        view.off('canvas-resize', this.resize, this)
        this.session?.destroy()
        this.hud.destroy()
        this.city.destroy()
    }
}
