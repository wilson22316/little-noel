// 背景音樂的樂譜（spec 10）：四首公共領域的傳統聖誕歌，由 src/audio/music.js 用程式演奏，不用任何錄音
// 曲名是場景裡的名稱，用英文
// 寫法：
// - melody：「音名八度:拍數」，例如 F#5:1.5；r 是休止符；小節用 | 隔開（每小節的拍數要等於 beatsPerBar）
// - chords：每小節一組和弦，用 | 隔開；一小節寫幾個和弦就平分那一小節（'C G7' 是前半 C、後半 G7）；- 是不彈
// - bells：加上雪橇鈴；repeat：整首重複幾次
export const songs = [
  {
    id: 'jingle-bells',
    title: 'Jingle Bells', // James Lord Pierpont, 1857
    bpm: 126,
    beatsPerBar: 4,
    bells: true,
    melody:
      'G4:1 E5:1 D5:1 C5:1 | G4:3 G4:0.5 G4:0.5 | G4:1 E5:1 D5:1 C5:1 | A4:4 | ' +
      'A4:1 F5:1 E5:1 D5:1 | B4:4 | G5:1 G5:1 F5:1 D5:1 | E5:4 | ' +
      'G4:1 E5:1 D5:1 C5:1 | G4:4 | G4:1 E5:1 D5:1 C5:1 | A4:3 A4:1 | ' +
      'A4:1 F5:1 E5:1 D5:1 | G5:1 G5:1 G5:1 G5:1 | A5:1 G5:1 F5:1 D5:1 | C5:3 r:1 | ' +
      'E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:0.5 | E5:4 | ' +
      'F5:1 F5:1 F5:1.5 F5:0.5 | F5:1 E5:1 E5:1 E5:0.5 E5:0.5 | E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2 | ' +
      'E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:0.5 | E5:4 | ' +
      'F5:1 F5:1 F5:1.5 F5:0.5 | F5:1 E5:1 E5:1 E5:0.5 E5:0.5 | G5:1 G5:1 F5:1 D5:1 | C5:4',
    chords:
      'C | C | C | F | F | G | G7 | C | C | C | C | F | F | G7 | G7 | C | ' +
      'C | C | C | C | F | C | D7 | G7 | C | C | C | C | F | C | G7 | C',
  },
  {
    id: 'deck-the-halls',
    title: 'Deck the Halls', // 威爾斯傳統曲調
    bpm: 112,
    beatsPerBar: 4,
    repeat: 2,
    melody:
      'G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 | C5:1 B4:1 C5:2 | ' +
      'G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 | C5:1 B4:1 C5:2 | ' +
      'D5:1.5 E5:0.5 F5:1 D5:1 | E5:1.5 F5:0.5 G5:1 D5:1 | E5:0.5 F#5:0.5 G5:1 A5:0.5 B5:0.5 C6:1 | B5:1 A5:1 G5:2 | ' +
      'G5:1.5 F5:0.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5 | E5:1 D5:1 C5:2',
    chords:
      'C | C | G7 C | C G7 C C | C | C | G7 C | C G7 C C | ' + 'G7 | C G7 | D7 G | G D7 G G | C | F C | F G7 | C G7 C C',
  },
  {
    id: 'we-wish-you',
    title: 'We Wish You a Merry Christmas', // 英國傳統曲調
    bpm: 144,
    beatsPerBar: 3,
    melody:
      'r:2 D5:1 | ' +
      'G5:1 G5:0.5 A5:0.5 G5:0.5 F#5:0.5 | E5:1 E5:1 E5:1 | A5:1 A5:0.5 B5:0.5 A5:0.5 G5:0.5 | F#5:1 D5:1 D5:1 | ' +
      'B5:1 B5:0.5 C6:0.5 B5:0.5 A5:0.5 | G5:1 E5:1 D5:0.5 D5:0.5 | E5:1 A5:1 F#5:1 | G5:2 D5:1 | ' +
      'G5:1 G5:1 G5:1 | F#5:2 F#5:1 | G5:1 F#5:1 E5:1 | D5:2 A5:1 | ' +
      'B5:1 A5:1 G5:1 | D6:1 D5:1 D5:0.5 D5:0.5 | E5:1 A5:1 F#5:1 | G5:2 D5:1 | ' +
      'G5:1 G5:0.5 A5:0.5 G5:0.5 F#5:0.5 | E5:1 E5:1 E5:1 | A5:1 A5:0.5 B5:0.5 A5:0.5 G5:0.5 | F#5:1 D5:1 D5:1 | ' +
      'B5:1 B5:0.5 C6:0.5 B5:0.5 A5:0.5 | G5:1 E5:1 D5:0.5 D5:0.5 | E5:1 A5:1 F#5:1 | G5:3',
    chords:
      '- | G | C | A7 | D | B7 | Em | C D D7 | G | ' + 'G | D | Em | D | G | D7 | C D D7 | G | ' + 'G | C | A7 | D | B7 | Em | C D D7 | G',
  },
  {
    id: 'silent-night',
    title: 'Silent Night', // Franz Xaver Gruber, 1818
    bpm: 84,
    beatsPerBar: 3,
    melody:
      'G4:1.5 A4:0.5 G4:1 | E4:3 | G4:1.5 A4:0.5 G4:1 | E4:3 | D5:2 D5:1 | B4:3 | C5:2 C5:1 | G4:3 | ' +
      'A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | A4:2 A4:1 | C5:1.5 B4:0.5 A4:1 | G4:1.5 A4:0.5 G4:1 | E4:3 | ' +
      'D5:2 D5:1 | F5:1.5 D5:0.5 B4:1 | C5:3 | E5:3 | C5:1 G4:1 E4:1 | G4:1.5 F4:0.5 D4:1 | C4:3 | r:3',
    chords:
      'C | C | C | C | G7 | G7 | C | C | ' + 'F | F | C | C | F | F | C | C | ' + 'G7 | G7 | C | C | C | G7 | C | -',
  },
]
