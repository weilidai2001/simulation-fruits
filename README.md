# Fruit, Rearranged

A lime becomes an armchair, an apple becomes a whale. Fourteen 3D animations that take fruit, veg and
coffee apart and put them back together as something else.

**See it live:** https://weilidai2001.github.io/simulation-fruits/

![A lime sliced and rebuilt as an armchair, and strawberries and raspberries stacked into an ice lolly](public/preview.jpg)

Inspired by a set of food-sculpture prints on a café wall. The shapes and positions follow those
pictures, but everything on the page is drawn by code in the browser: there are no photos, scans or
downloaded models in it. This is a fan-made tribute and is not connected with any café.

**To open it offline:** run the build below, then double-click `dist/index.html`. It is one
self-contained file.

## The pictures

| From | To |
| --- | --- |
| Lime | Armchair |
| Grapes | Bottle of white |
| Apple | Whale |
| Radicchio, asparagus and chives | Butterfly |
| Strawberries and raspberries | Ice lolly |
| Coffee cherry | Runner |
| Mint | Flower |
| Radishes and cheese | Mouse |
| Cinnamon and chillies | Campfire |
| Blueberries and a nut | Boat |
| Basil, chives and cinnamon | Broom |
| Sack of coffee | Barista |
| Two sacks of coffee | Handshake |
| Coffee cherry | Treble clef |

Each has its own address, such as [`#whale`](https://weilidai2001.github.io/simulation-fruits/#whale).

## Controls

| Action | How |
| --- | --- |
| Move through a transformation by hand | Drag the slider |
| Play or pause | The round button, or space |
| Next or previous picture | Arrow keys, the arrows, or a swipe |
| Go to a picture | Its thumbnail |
| Play the picture again | Click or tap it |
| Look around | Move the mouse, or drag |

If the device asks for reduced motion, nothing plays on its own and the pictures start finished.

## Working on it

    npm install
    npm run dev      # http://localhost:5211
    npm run build    # writes dist/index.html

Every push to `main` rebuilds and publishes the live page (`.github/workflows/pages.yml`).

`/lab.html` on the dev server is a contact sheet of every piece at several moments. Try
`?only=whale,boat&t=0,.5,1`, or add `&life=2` to see two seconds into the finished piece's own movement.

`/overlap.html` rebuilds every part as a 3D solid at each moment and lists any that pass through each other, the
board or the table. Try `/overlap.html?only=whale`, add `&sheets` to include leaf against leaf, or `&idle` to check
the movement that plays once a piece is finished.

| File | What it makes |
| --- | --- |
| `src/exhibits/*.js` | One file per picture. `pose(t, k, time)` places everything: `t` runs from fruit (0) to finished (1), `k` fades in the movement at the end |
| `src/exhibits/index.js` | The order on the wall |
| `src/core/kit.js` | Shapes: solids that slice and morph, tubes, cloth, leaves, easing |
| `src/core/look.js` | Skins and textures: peel, flesh, hessian, bark, leaves, beans |
| `src/core/stage.js` | The wall, boards, lamps, light and shadows |
| `src/main.js` | Camera, player, slider and controls |
| `src/overlap.js` | The overlap checker behind `/overlap.html` |
| `src/thumbs/` | Thumbnails, taken from the lab |
