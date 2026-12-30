# Saurabh Kumar · Portfolio

[Portfolio](https://saurabh-110.github.io/saurabh-kumar-portfolio/) · [Printable résumé](https://saurabh-110.github.io/saurabh-kumar-portfolio/resume.html) · [LinkedIn](https://www.linkedin.com/in/saurabh-kumar-7692b1223/)

Six case studies across analytics, machine learning and software development, alongside my experience and education at IIT Kharagpur.

- **Analytics** — how adjusting for destination and month changed the seller investigation order in Olist.
- **Machine learning** — how I evaluated models for simulated ground vibration, iron ore quality and rock identification.
- **Software** — how I built a hint-based coding assistant and compared pathfinding algorithms on the same grid.

## Explore in 3D

Drag the mountain horizontally or use the arrow buttons to rotate it. The cube returns to the starting angle. **Redraw** generates a new landscape. Keyboard users can focus the terrain, rotate with the arrow keys and reset with Home.

The terrain renderer projects a procedural height field onto a canvas and draws exposed rock layers underneath. It redraws on interaction or resize. Card tilt and entrance animations respect the system’s reduced-motion setting.

## Run locally

Serve the repository root with Python 3.

```sh
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). The site uses HTML, CSS and JavaScript without a build step, external font requests or an API key.

## Project files

| File | Purpose |
| --- | --- |
| [index.html](index.html) | Project details, experience, skills and contact links |
| [style.css](style.css) | Responsive layout, colors, typography and focus states |
| [index.js](index.js) | Project filters, dialogs, terrain generator and project illustrations |
| [resume.html](resume.html) | One-page public résumé with a print stylesheet |

The Olist graphic shows selected seller ranks from the matched-order analysis. The terrain and other project graphics are illustrations. The BlastIQ evaluation uses synthetic data.

To check a change, open the project filters, navigate each dialog by keyboard, try the mobile layout and print the résumé to A4. Publish through GitHub Pages from the repository root.
