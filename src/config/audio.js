// 聲音（spec 10）：背景音樂和環境音全部用 Web Audio 即時合成，不用音檔
// 背景音樂是公共領域的聖誕歌（樂譜在 src/data/songs.js），旋律用音樂盒的音色；環境音是合成的風聲、爐火聲
// 音量（level）都是 0～1 的倍數；時間單位是秒
export const audioConfig = {
  defaultMusicVolume: 0.6, // 第一次進來的音樂音量（設定頁的滑桿，0～1）
  defaultSfxVolume: 0.7, // 第一次進來的音效音量（目前是環境音）
  volumeCurve: 2, // 滑桿位置到實際音量的曲線（平方：小音量比較好調）
  master: 0.9, // 總音量
  volumeSmoothing: 0.08, // 改音量時的平滑時間
  tick: 0.05, // 多久排一次接下來的音符、更新環境音
  lookahead: 0.3, // 音符提前多久排好（比 tick 長，畫面忙的時候聲音才不會斷）

  music: {
    level: 0.55, // 音樂整體音量
    startDelay: 1, // 第一次出聲後多久開始第一首
    gapBetweenSongs: 3, // 兩首歌之間停多久
    // 旋律：音樂盒（正弦波＋兩個八度上的泛音，敲下去慢慢消失）
    melody: { level: 0.3, attack: 0.004, decay: 1.4, overtone: 0.18, overtoneDecay: 0.35, overtoneRatio: 4 },
    chords: { level: 0.05, attack: 0.08, release: 0.25 }, // 和弦（三角波，輕輕墊在後面）
    bass: { level: 0.14, attack: 0.01, decay: 0.8 }, // 低音（三角波）
    bells: { level: 0.05, decay: 0.09, frequency: 6500, q: 1.5 }, // 雪橇鈴（樂譜有標 bells 的歌才有）
    reverb: { seconds: 2.2, decay: 3, wet: 0.3 }, // 殘響：用雜訊做的衝擊響應（decay 越大消失得越快；seconds、decay 改了要重新整理）
  },

  ambience: {
    fade: 0.8, // 進出室內時環境音的漸變時間
    // 風聲：棕色雜訊＋低通，隨機一陣一陣；屋裡變小、變悶
    wind: {
      outdoor: 0.32,
      indoor: 0.05,
      filter: 380, // 低通的頻率（Hz），風大時升到 gustFilter
      gustFilter: 900,
      indoorFilter: 220,
      gustSeconds: 6, // 一陣風大約多久
      gustDepth: 0.55, // 風最小時剩多少（1 - gustDepth）
    },
    // 爐火：低沉的轟聲＋隨機的嗶剝聲
    fire: {
      level: 0.5,
      roar: 0.3, // 轟聲
      roarFilter: 280,
      crackle: 0.6, // 嗶剝聲
      crackleSeconds: 0.03, // 一聲嗶剝多長
      cracklesPerSecond: 6,
      crackleFilter: 2400, // 高通的頻率（Hz）
    },
    places: { home: 1, bakery: 0.6, 'post-office': 0.35, gingerbread: 0.8 }, // 各室內聽到的爐火大小（家裡是壁爐、麵包店是磚窯、郵局是小鐵爐、薑餅屋是巧克力壁爐）
  },
}
