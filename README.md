# Saurabh Kumar · One island, four stops

[Visit the island](https://saurabh-110.github.io/saurabh-kumar-portfolio/) · [Choose a project](https://saurabh-110.github.io/saurabh-kumar-portfolio/#work) · [Résumé (PDF)](https://saurabh-110.github.io/saurabh-kumar-portfolio/assets/Saurabh_kumar_cv.pdf) · [LinkedIn](https://www.linkedin.com/in/saurabh-kumar-7692b1223/)

![The campus, mine, data lab and software studio on a miniature island](assets/island.webp)

I studied mining engineering at IIT Kharagpur. This portfolio follows my path from studying ground vibration to analyzing orders and building software.

## Take the passenger seat

Scroll through the tour or use the left and right arrow keys. Select a project to ride with me to its location. **Change stop** redirects the jeep from its current position. **Skip ride** or Escape opens the case study immediately. Escape also closes a panel. The top navigation provides direct access to projects, experience and my résumé.

| Destination | Case study |
| --- | --- |
| Data lab | [E-commerce operations intelligence](https://saurabh-110.github.io/saurabh-kumar-portfolio/#olist-notes) |
| Blast research | [BlastIQ](https://saurabh-110.github.io/saurabh-kumar-portfolio/#blast-notes) |
| Processing plant | [Iron ore quality prediction](https://saurabh-110.github.io/saurabh-kumar-portfolio/#ore-notes) |
| Software studio | [AI coding tutor](https://saurabh-110.github.io/saurabh-kumar-portfolio/#tutor-notes) |
| Algorithm lab | [Pathfinding visualizer](https://saurabh-110.github.io/saurabh-kumar-portfolio/#path-notes) |
| Geology centre | [Rock identification](https://saurabh-110.github.io/saurabh-kumar-portfolio/#rock-notes) |

## Run locally

From the repository root, run the following command with Python 3 and open [localhost:8000](http://localhost:8000).

```sh
python -m http.server 8000
```

GitHub Pages serves the root of the main branch. No API key, database or build step is required.

## How it works

- [index.html](index.html) provides the scroll chapters, navigation and six project templates.
- [style.css](style.css) controls desktop and mobile layouts, night mode and reading areas.
- [road.js](road.js) samples a closed Catmull–Rom spline by distance. The road, vehicle, GPS and mini-map all use these coordinates.
- [landscape.js](landscape.js) shapes the mine, river banks and cliff faces. Continuous water surfaces, animated foam and spray connect the bridge to the lower pool.
- [world.js](world.js) builds the architecture, driver, jeep and interior scenes using Three.js. Shared meshes, cached shadows and adaptive rendering resolution limit GPU work.
- [index.js](index.js) coordinates scroll position, camera transitions, destination changes, keyboard controls and project dialogs.
- [Saurabh_kumar_cv.pdf](assets/Saurabh_kumar_cv.pdf) is the downloadable résumé. The old `resume.html` URL redirects to this file.

Drag the scene to orbit when WebGL 2 is available. Browsers without WebGL 2 skip the 3D downloads and use an illustrated map. When a ride starts, the map loads the relevant frames from a set of 180 pre-rendered passenger views. If the graphics driver stalls repeatedly, the tour can use those frames for the ride and return to 3D at the destination. The reduced-motion setting skips the ride and opens project details directly.

The island is a real-time 3D diorama. The buildings, driver, vehicle and pass are stylized illustrations. The Olist room displays historical results for January 2017 through August 2018. BlastIQ was evaluated on simulated data.

### Landscape rendering

The two original AI-generated texture atlases are stored locally. [Escarpment](assets/escarpment.webp) supplies dry rock, damp slate, groundcover and exposed mine strata. [Canopy](assets/canopy.webp) supplies branches, flowers and hanging ferns. The renderer maps these materials onto procedural terrain, individual boulders and curved foliage meshes. Falling water follows a parabolic path from an uneven crest. A shader adds ripples, reflections, foam and fine streams, and instanced droplets break up the splash.

The scene uses a cached shadow map and reduces pixel density after a sustained drop in frame rate. Enable reduced motion in your device settings to explore stationary views. If WebGL or the texture files are unavailable, the portfolio keeps the illustrated tour and project links available.

## Browser checks

The optional [Chromium tests](tests/test_portfolio.py) cover map labels, short screens, direct links, all six projects, reduced motion, zoom and changing stops. Run these commands in the repository root with Python 3 in a virtual environment.

```sh
python -m pip install playwright
python -m playwright install chromium
python -m unittest discover -s tests -v
```

The tests serve local files through Playwright and disable WebGL to exercise the fallback. To check the 3D renderer separately, open the local site with WebGL 2 enabled, drag to rotate, switch to night mode and take a ride.

## Dependencies

[Manrope](assets/manrope-LICENSE.txt) and [Three.js](vendor/three-LICENSE.txt) are served locally. To rebuild the renderer dependency, install three@0.180.0 and esbuild locally, then run the following command from the repository root.

```sh
npx esbuild vendor/entry.mjs --bundle --format=esm --minify --outfile=vendor/three.js
```
