// 聲音（spec 10）：背景音樂、環境音和互動音效全部用 Web Audio 即時合成，不用音檔
// 背景音樂是公共領域的聖誕歌（樂譜在 src/data/songs.js），旋律用音樂盒的音色；環境音是合成的風聲、爐火聲；
// 互動音效（階段 5）是合成的鈴聲、刷刷聲、狗叫貓叫（src/audio/sfx.js）
// 音量（level）都是 0～1 的倍數；時間單位是秒
export const audioConfig = {
  defaultMusicVolume: 0.6, // 第一次進來的音樂音量（設定頁的滑桿，0～1）
  defaultSfxVolume: 0.7, // 第一次進來的音效音量（環境音和互動音效）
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

  // 互動音效（階段 5、spec 16）：跟著「音效音量」；聲部的寫法見 src/audio/sfx.js（頻率 Hz、時間秒、level 是音量）
  sfx: {
    level: 0.8, // 音效整體音量
    bell: { attack: 0.004, overtone: 0.18, overtoneRatio: 4 }, // 鈴聲共用的音色（同音樂盒）
    cues: {
      // 掛吊飾、擺上大餐、領禮物袋：一串往上的小鈴聲
      sparkle: [{ type: 'bell', notes: [1318.5, 1568, 1975.5, 2637], gap: 0.06, level: 0.18, decay: 0.6 }],
      // 取下吊飾、收拾大餐：輕輕刷一聲
      swish: [{ type: 'noise', from: 2500, to: 700, q: 1.2, seconds: 0.35, attack: 0.03, level: 0.5 }],
      // 點蠟燭：劃火柴（沙）＋火點著（呼）
      candle: [
        { type: 'noise', from: 4000, to: 2500, q: 2, seconds: 0.12, attack: 0.005, level: 0.6 },
        { type: 'noise', from: 400, to: 900, q: 0.8, seconds: 0.4, attack: 0.05, level: 0.45, delay: 0.1 },
      ],
      // 吹熄蠟燭：呼～
      blow: [{ type: 'noise', from: 1200, to: 300, q: 0.7, seconds: 0.5, attack: 0.04, level: 0.6 }],
      // 小狗：汪汪（音高很快往下掉）
      woof: [{ type: 'tone', wave: 'sawtooth', from: 520, via: 380, to: 200, seconds: 0.16, attack: 0.01, level: 0.3, filter: 1100, repeat: 2, gap: 0.24 }],
      // 小貓：喵（先往上再往下）
      meow: [{ type: 'tone', wave: 'triangle', from: 550, via: 900, to: 480, seconds: 0.5, attack: 0.05, level: 0.3, filter: 2400 }],
      // 投信：紙沙一聲＋信掉進去叮一聲
      letter: [
        { type: 'noise', from: 3000, to: 1500, q: 1, seconds: 0.25, attack: 0.02, level: 0.45 },
        { type: 'bell', notes: [1760], level: 0.2, decay: 0.9, delay: 0.75 },
      ],
      // 丟禮物：咻～往下
      drop: [{ type: 'noise', from: 2200, to: 400, q: 3, seconds: 0.7, attack: 0.05, level: 0.6 }],
      // 禮物掉進煙囪：叮咚
      gift: [{ type: 'bell', notes: [1568, 1046.5], gap: 0.14, level: 0.22, decay: 0.8 }],
      // 從煙囪下來：咻～咚
      chimney: [
        { type: 'noise', from: 1800, to: 250, q: 2, seconds: 0.6, attack: 0.04, level: 0.55 },
        { type: 'tone', wave: 'sine', from: 160, to: 55, seconds: 0.3, attack: 0.005, level: 0.5, filter: 400, delay: 0.5 },
      ],
      // 換上聖誕老人裝、禮物全部送完：往上的琶音＋一串小鈴聲
      celebrate: [
        { type: 'bell', notes: [1046.5, 1318.5, 1568, 2093], gap: 0.1, level: 0.2, decay: 1.2 },
        { type: 'bell', notes: [2637, 3136, 3520, 4186], gap: 0.05, level: 0.08, decay: 0.5, delay: 0.45 },
      ],
      // 階段 7 點東西（spec 18.5）
      // 點建築打開地點卡片：輕輕「啵」一聲
      tap: [{ type: 'tone', wave: 'sine', from: 900, to: 520, seconds: 0.09, attack: 0.004, level: 0.25, filter: 2000 }],
      // 點路人：兩聲上揚的小鈴（打招呼）
      greet: [{ type: 'bell', notes: [1318.5, 1760], gap: 0.09, level: 0.16, decay: 0.5 }],
      // 點麋鹿：雪橇鈴搖兩下
      jingle: [{ type: 'bell', notes: [3136, 3520, 3136, 3520], gap: 0.05, level: 0.08, decay: 0.25 }],
      // 點鄰居的房子：煙囪「噗」一聲
      puff: [{ type: 'noise', from: 900, to: 250, q: 0.8, seconds: 0.4, attack: 0.02, level: 0.5 }],
    },
  },
}
