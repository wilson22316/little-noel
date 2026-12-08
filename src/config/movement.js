// 移動設定（spec 4.3）
export const movementConfig = {
  walkSpeed: 3, // 走路速度（公尺/秒）
  runSpeed: 7.5, // 跑步速度（公尺/秒）
  autoRunDelay: 2.5, // 朝同一方向連續移動多久後自動加速成跑步（秒，只影響電腦鍵盤）
  runAccelTime: 0.6, // 走到跑（或跑回走）的加速時間（秒）
  startTime: 0.15, // 從停著到走路速度要多久（秒）
  stopTime: 0.12, // 放開按鍵後多久停下（秒）
  turnResetAngle: 60, // 方向一次改變超過幾度算「大幅轉向」，回到走路
  directionFollowRate: 2.5, // 緩慢轉彎時「同一方向」的參考跟著轉的速度（每秒）
  turnSpeed: 10, // 角色轉身的速度（弧度/秒）
  collisionRadius: 0.45, // 玩家的碰撞半徑（公尺）
  collisionIterations: 3, // 每一格畫面推開碰撞的次數（角落比較不會卡住）
  maxStepLength: 0.2, // 一格畫面移動超過這個距離就分成幾小步檢查碰撞（畫面卡頓時才不會穿過薄牆）
  stickDeadZone: 0.15, // 手機搖桿：推不到這個比例當作沒推
  stickRunThreshold: 0.9, // 手機搖桿：推超過這個比例算推到底，立刻跑
  maxFrameTime: 0.1, // 一格畫面最多算幾秒（切回分頁時不會瞬間移動一大段）
}
