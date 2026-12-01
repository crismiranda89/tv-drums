# Bateria TV

3D rhythm drum game for the phone and the TV: hi-hat, snare and floor tom, notes fall onto the drums, hit them on the beat to build combo and multiplier.

- **TV (pointer remote / air mouse):** the stick follows the pointer, rising from below the screen. Lift it, then drop it onto the drum as the ring lands.
- **Phone:** tap the drums.
- Runs on Samsung (Tizen) and LG (webOS) TV browsers; graphics lower themselves on slower devices.

Play: https://crismiranda89.github.io/tv-drums/ · Old free-play kit: https://crismiranda89.github.io/tv-drums/classic.html

## Pulse Rail

Neon rhythm rail shooter: the city moves to the music, shoot enemies on the beat with the pointer remote (pistol or kid-friendly shotgun).

Play: https://crismiranda89.github.io/tv-drums/pulserail/ opens a "Who's playing?" page: **Kids** goes to Pulse Rail Kids, **Grown-ups** asks a quiz PIN (the meaning of the universe) and then opens the game (`pulserail/play.html`, currently v15). The PIN only keeps small children out; it is not security. Earlier versions: `pulserail/pulserail-v1.html` … `pulserail-v12.html`. Record plays (Red button or R) sends a performance log to Jarvis on the home network; if the TV cannot reach it, "Send log by phone" shows two QR codes to scan: 1 = summary of the whole play, 2 = every frame from the start of the recording until the code is full (a few seconds).

**Pulse Rail Kids** — the same game re-dressed for small children (sunny forest road, rainbow arches, round Boppers that throw soap bubbles, confetti pops, happy songs, no way to lose; every song ends with Big Bop, a giant crowned Bopper on 3 balloons to pop (he floats home waving if you don't); toys: magic wand with a star tip and rainbow spells, water cannon, laser). Play: https://crismiranda89.github.io/tv-drums/pulserail-kids/

**Benchmark (hands-free performance test):** add `?bench=1` to either game's link (or press Benchmark in the menu). The game plays itself for about 1.5 minutes (steady play, the Measure, three quality levels, every weapon), then shows the two QR codes to scan with a phone (it also tries to send the log straight to Jarvis in the background and says on screen whether that worked).

Pulse Rail Arcade (new, A1): https://crismiranda89.github.io/tv-drums/pulserail/arcade.html — a 90s-style light-gun mode on the same engine: threat rings on each robot (shoot before red), robots step out of doorways in the buildings, reload with ↓ or by itself (no cover since A2: hard with a remote), core shots, don't-shoot citizens, a route fork (Skyway / Underpass) and a boss. Versions: `pulserail/arcade-a1.html`, `arcade-a2.html`, `arcade-a3.html` (A3: robots always placed on screen, long waves end).

## Star Blade (Espada de Luz)

Light-blade rhythm game for the TV pointer remote: the blade rises from below the screen to the pointer; boxes, balls and stars fly in on the beat and are cut by sweeping the blade through them. Three levels: **Touch** (any touch cuts), **Slice** (boxes show an arrow, 4 directions; balls any way), **Master** (8 directions, faster, pairs). No way to lose. D-pad remotes: an arrow swings the blade that way through the nearest object. Same songs as Pulse Rail Kids (recorded tracks, synth fallback) and the same engine tricks (device profile, 1280 px on TVs, baked lighting, instanced sparks, shader warm-up, auto-tune quality ladder, play logs to Jarvis).

Play: https://crismiranda89.github.io/tv-drums/saber/ · `?auto=1&level=0|1|2&song=0|1|2` = the bot plays (tests/demos) · blue key or D = fps/quality overlay.
