<div align="center">

# 🏎️ HighwayRush — Neon Highway Rush

**A 3D perspective rhythm highway car-dodging game where both your car speed and the song tempo continuously accelerate as you drive.**

![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas%203D-00f0ff?style=for-the-badge)
![Web Audio API](https://img.shields.io/badge/Web%20Audio-Dynamic%20BPM-ff2e93?style=for-the-badge)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-7c3aed?style=for-the-badge)
![Mobile Ready](https://img.shields.io/badge/Controls-Touch%20%26%20Swipe-ffb800?style=for-the-badge)

</div>

---

## ✨ Features

- **⚡ Escalating Speed & Song Tempo:** Your car speed (`120 km/h`+) and music tempo (`1.00x` → `2.10x`) scale up together in real time as you survive longer.
- **🎵 Dual Audio Engine (`audio.js`):**
  - **Built-in Synthwave Sequencer:** Procedural Web Audio kick, snare, hi-hats, bassline, and arpeggiated lead whose BPM accelerates dynamically with your car.
  - **Custom Song Upload:** Play your own **MP3 / WAV / OGG** tracks—playback speed ramps up with your car while preserving pitch (`preservesPitch`).
- **🌆 3D Perspective Neon Cityscape:**
  - 3-lane highway with scrolling 3D buildings (lit front and highway-facing side windows), paved city ground base, static night-sky stars, and a static corner moon.
- **🎨 4 Selectable Highway Themes:** Switch anytime in **Settings** between **Midnight Neon**, **Cyber Sunset**, **Emerald Aurora**, and **Solar Eclipse** (saved in `localStorage`).
- **🔥 Smart Traffic & Near-Miss Combos:**
  - Speed-scaled wave spacing keeps dodging fair at high speeds while always leaving at least one open lane.
  - Earn **CLOSE CALL! +50** bonuses for narrowly dodging oncoming cars.
- **📱 Built for Desktop & Mobile:**
  - Responsive HUD, safe-area support, mobile-tuned DPR/canvas performance, and one-handed swipe steering.

---

## 🎮 Controls

| Action | Desktop | Mobile |
| :--- | :--- | :--- |
| **Steer Left / Right** | `←` / `→` or `A` / `D` | **One-handed Swipe** anywhere on screen or **LEFT / RIGHT** buttons |
| **Pause / Resume** | `P` or `Esc` | **Pause** button (`⏸`) in top HUD |
| **Settings (Music & Theme)** | Click **⚙** or **SETTINGS** | Tap **⚙** or **SETTINGS** |
| **Start / Restart** | `Enter` or **START DRIVING** | Tap **START DRIVING** |

---

## 🚀 Quick Start

1. **Clone the repository:**
   ```bash
   git clone https://github.com/AMSearth/HighwayRush.git
   cd HighwayRush
   ```

2. **Start a local static server:**
   ```bash
   python -m http.server 8080
   ```
   *(Or use any static server like `npx serve .` or VS Code Live Server.)*

3. **Play:**
   Open **`http://localhost:8080`** in your desktop or mobile browser and hit **START DRIVING**.

---

## 📁 Project Structure

```text
HighwayRush/
├── index.html   # Game layout, HUD, Pause & Settings modals
├── style.css    # Responsive neon UI, themes, and mobile controls
├── audio.js     # RhythmAudioEngine (dynamic BPM synth + custom audio)
├── game.js      # 3D perspective renderer, traffic AI, swipe & steering logic
└── README.md    # Documentation
```
