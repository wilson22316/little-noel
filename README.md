# Little Noel

用 three.js 做的 3D 聖誕小島，可以在裡面散步、逛街、進屋。手機與電腦都能玩。

線上版：<https://little-noel.pages.dev/>

## 狀態

階段 3（中圈完成與傳送動畫）完成，進度見[分階段計畫](docs/roadmap.md)。

## 開發

需要 Node.js 24（版本見 `.node-version`）。

```sh
npm install      # 安裝套件
npm run dev      # 開發模式（含 lil-gui 調整面板）
npm run build    # 建置正式版到 dist/
```

## 技術棧

- Vite + Vue 3 + Pinia
- three.js
- 部署：Cloudflare Pages

## 文件

- [規格](docs/spec.md)
- [分階段計畫](docs/roadmap.md)
