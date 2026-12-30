# From mines to models · Saurabh Kumar

[Explore the portfolio](https://saurabh-110.github.io/saurabh-kumar-portfolio/) · [Six projects](https://saurabh-110.github.io/saurabh-kumar-portfolio/#work) · [Printable résumé](https://saurabh-110.github.io/saurabh-kumar-portfolio/resume.html) · [LinkedIn](https://www.linkedin.com/in/saurabh-kumar-7692b1223/)

![A haul truck above the terraced pit at sunset](assets/scene-0.webp)

I studied mining engineering at IIT Kharagpur. My portfolio follows the questions that took me from studying rock and ground vibration to building data tools and software.

| Scene | Work |
| --- | --- |
| [The mine](https://saurabh-110.github.io/saurabh-kumar-portfolio/#mine) | My background and the start of the journey |
| [Process plant](https://saurabh-110.github.io/saurabh-kumar-portfolio/#plant) | Predicting vibration from simulated blasts and estimating iron ore quality |
| [Control room](https://saurabh-110.github.io/saurabh-kumar-portfolio/#control) | Comparing Olist sellers across 91,862 orders matched by destination and purchase month |
| [Software lab](https://saurabh-110.github.io/saurabh-kumar-portfolio/#lab) | Comparing pathfinding algorithms and building an AI tutor |

## Controls

Scroll, swipe vertically, press the left and right arrow keys or select a chapter. Drag the scene to change the camera angle and use the circular reset button to return. Open **Projects** to filter the case studies or jump to **Experience**, **About** or the résumé. Escape closes a detail panel.

## Run locally

From the repository root, run the following command with Python 3 and open [localhost:8000](http://localhost:8000).

```sh
python -m http.server 8000
```

GitHub Pages serves the root of the main branch. No build step or API key is needed.

- [index.html](index.html) contains the chapter text, case studies and profile.
- [index.js](index.js) handles navigation, project filters and accessible dialogs.
- [world.js](world.js) builds the geometry, lighting, dashboard textures and camera paths in Three.js.
- [style.css](style.css) handles responsive layout, focus and reduced motion.
- [resume.html](resume.html) provides a separate printable résumé.

The renderer draws on demand and reuses geometry. Browsers without WebGL 2 display stills rendered from the same four views. Reduced motion skips camera transitions. The mine and lab are illustrations. The control room displays historical Olist results from January 2017 through August 2018. BlastIQ uses simulated records.

## Local dependencies

[Manrope](assets/manrope-LICENSE.txt) and [Three.js](vendor/three-LICENSE.txt) are served locally. To rebuild the renderer dependency, install three@0.180.0 and esbuild locally, then run the following command from the repository root.

```sh
npx esbuild vendor/entry.mjs --bundle --format=esm --minify --outfile=vendor/three.js
```
