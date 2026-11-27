// 模块 01 · 可调参数。视野、移动和音量都在这里调，不用改关卡代码。
export const SETTINGS = Object.freeze({
  laughInterval: 10, laughRange: 15, catchSeconds: 3, coolSeconds: 3,
  viewAngle: Math.PI * 0.62, viewRange: 6.3, eye: 1.93,
  walk: 2.5, sprint: 4.55, crouch: 1.32, playerRadius: 0.19,
  standingEye: 1.56, crouchingEye: 0.63, interactRange: 1.65,
  wallHeight: 2.65, coverHeight: 0.98,
});
export const SOUND = Object.freeze({ quiet: 0, switch: 3.3, drawer: 5, metal: 8.5, fan: 9.5, speaker: 13 });
