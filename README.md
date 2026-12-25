# HighwayRush (Neon Highway Rush)

A 3D perspective rhythm highway car-dodging game where both your **car speed** and the **song tempo** continuously accelerate as you drive.

## Features

- **Dynamic Speed & Music Tempo:** Your car speed (`120 km/h` upward) and the music BPM (`1.00x` up to `2.10x`) ramp up together as you survive longer.
- **Built-in Synthwave Sequencer & Custom Audio:**
  - Procedural Web Audio API synthwave/EDM beat (kick, snare, hi-hats, bassline, and arpeggiated lead) with real-time dynamic BPM scaling.
  - Upload your own **MP3 / WAV / OGG** track—playback speed increases with car speed while preserving pitch (`preservesPitch`).
- **3D Perspective Neon Highway:**
  - 3-lane highway with scrolling 3D roadside buildings (front and highway-facing side-wall windows), paved city ground base, static night-sky stars, and a static corner moon.
  - **4 Selectable Background Themes:** *Midnight Neon*, *Cyber Sunset*, *Emerald Aurora*, and *Solar Eclipse*.
- **Smart Traffic & Near-Miss Bonuses:**
  - Traffic waves scale their spacing with your speed while always leaving at least one open lane to dodge into.
  - Earn **+50 CLOSE CALL** bonuses for passing oncoming cars at close range.
- **Controls & Pause/Settings:**
  - On-screen **LEFT / RIGHT** buttons, **one-handed swipe left/right** on mobile, or keyboard **`←` / `→`** and **`A` / `D`**.
  - **Pause** button (`P` or `Esc`) and dedicated **Settings** modal for switching music tracks and highway themes.
  - Local high-score persistence (`localStorage`).

## How to Start the Game

1. **Clone or download** this repository:
   ```bash
   git clone https://github.com/AMSearth/HighwayRush.git
   cd HighwayRush
   ```
2. **Start a local static server** (recommended so Web Audio and custom audio files work cleanly):
   ```bash
   python -m http.server 8080
   ```
   *(Or use any static file server such as `npx serve .` or VS Code Live Server.)*
3. **Open in your browser:**
   Navigate to `http://localhost:8080`, click **START DRIVING**, and use the **LEFT / RIGHT** buttons (or `←` / `→` / `A` / `D` keys) to dodge oncoming cars.
