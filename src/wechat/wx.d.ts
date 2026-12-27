// 只声明用到的那部分 wx 接口（微信小游戏）。官方文档：developers.weixin.qq.com/minigame/dev/api
declare const wx: WxApi;
declare const GameGlobal: Record<string, unknown>;
interface WxTouch { clientX: number; clientY: number; identifier: number }
interface WxTouchEvent { touches: WxTouch[]; changedTouches: WxTouch[] }
interface WxInnerAudio { src: string; loop: boolean; volume: number; play(): void; pause(): void; stop(): void; seek(t: number): void; destroy(): void; onError(cb: (e: unknown) => void): void }
interface WxFs { writeFile(o: { filePath: string; data: ArrayBuffer | string; encoding?: string; success?: () => void; fail?: (e: unknown) => void }): void }
interface WxApi {
  createCanvas(): HTMLCanvasElement;
  createImage(): { src: string; width: number; height: number; onload: () => void; onerror: (e?: unknown) => void };
  loadSubpackage?(o: { name: string; success?: () => void; fail?: (e: unknown) => void }): unknown;
  getWindowInfo?(): { windowWidth: number; windowHeight: number; pixelRatio: number; safeArea?: { top: number; bottom: number; left: number; right: number; height: number }; statusBarHeight?: number };
  getSystemInfoSync(): { windowWidth: number; windowHeight: number; pixelRatio: number; safeArea?: { top: number; bottom: number }; statusBarHeight?: number };
  getMenuButtonBoundingClientRect?(): { top: number; bottom: number; left: number; right: number; width: number; height: number };
  onTouchStart(cb: (e: WxTouchEvent) => void): void;
  onTouchMove(cb: (e: WxTouchEvent) => void): void;
  onTouchEnd(cb: (e: WxTouchEvent) => void): void;
  onTouchCancel(cb: (e: WxTouchEvent) => void): void;
  onShow(cb: () => void): void;
  onHide(cb: () => void): void;
  getStorageSync(key: string): string | undefined;
  setStorageSync(key: string, value: string): void;
  removeStorageSync(key: string): void;
  setClipboardData(o: { data: string; success?: () => void; fail?: () => void }): void;
  getClipboardData(o: { success?: (r: { data: string }) => void; fail?: () => void }): void;
  createInnerAudioContext(): WxInnerAudio;
  getFileSystemManager(): WxFs;
  env: { USER_DATA_PATH: string };
  showToast?(o: { title: string; icon?: string; duration?: number }): void;
}
