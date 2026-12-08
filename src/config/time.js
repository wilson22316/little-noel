// 白天／夜晚（spec 9）：兩組燈光、天空、霧的數值，切換時在兩組之間漸變
export const timeConfig = {
  defaultTime: 'night', // 第一次進來的時間：'day' 或 'night'
  transitionSeconds: 1.5, // 切換日夜的漸變秒數
  indoorTransitionSeconds: 0.4, // 進出室內時燈光的漸變秒數

  day: {
    skyTop: '#cfe0f5', // 天頂
    skyHorizon: '#f1f6fc', // 地平線（霧也用這個顏色，海的盡頭才會融進背景）
    skyBottom: '#e3ecf7', // 地平線以下
    fogNear: 140, // 霧從多遠開始
    fogFar: 700, // 多遠完全看不見
    seaColor: '#5b8ac7',
    ambientSky: '#f3f1ea', // 環境光：來自天空的顏色
    ambientGround: '#a9a7a0', // 環境光：來自地面的反光
    ambientIntensity: 1.7,
    sunColor: '#fff2dd', // 太陽（夜晚是月光）
    sunIntensity: 2.4,
    sunDirection: { x: -14, y: 22, z: 10 }, // 光從哪個方向照過來
    exposure: 0.7, // 曝光
    stars: 0, // 星星亮度
    // 夜晚會亮的東西（spec 9：窗戶、路燈、聖誕樹燈串）
    windowColor: '#59617a', // 窗戶
    lampColor: '#e8dfc8', // 路燈、壁燈
    bulbBrightness: 0.6, // 燈串
    signBrightness: 1, // 招牌
    haloOpacity: 0, // 燈的光暈
    treeGlow: 0, // 聖誕樹照亮廣場的暖光
    // 室內（spec 7）：進屋後環境光換成室內的顏色，太陽光變弱
    indoorAmbientSky: '#fff3e0',
    indoorAmbientGround: '#b89a80',
    indoorAmbientIntensity: 1.9,
    indoorSunIntensity: 0.5,
    paneColor: '#dbe7f5', // 從室內看出去的窗戶
    fireGlow: 0.25, // 火爐照亮地面的暖光
  },

  night: {
    skyTop: '#0e1f4a',
    skyHorizon: '#22417f',
    skyBottom: '#1b3466',
    fogNear: 90,
    fogFar: 560,
    seaColor: '#2c4f8f',
    ambientSky: '#6070a0',
    ambientGround: '#262a3c',
    ambientIntensity: 1.2,
    sunColor: '#a9b8e0',
    sunIntensity: 0.8,
    sunDirection: { x: 12, y: 22, z: -6 },
    exposure: 0.8,
    stars: 1,
    windowColor: '#ffcf7a',
    lampColor: '#ffe6b0',
    bulbBrightness: 1,
    signBrightness: 0.9,
    haloOpacity: 0.85,
    treeGlow: 0.4,
    indoorAmbientSky: '#ffd9a8',
    indoorAmbientGround: '#7a5a48',
    indoorAmbientIntensity: 1.5,
    indoorSunIntensity: 0.15,
    paneColor: '#1d2f63',
    fireGlow: 0.6,
  },
}
