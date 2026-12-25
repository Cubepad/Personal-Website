# Personal Portfolio Website

A modern, responsive personal portfolio website built with HTML, CSS, and vanilla JavaScript. The home page is a handheld game console: every project is a cartridge that plugs into it and opens on its own page. It works without a powerful device, by keyboard and on phones, in both light and dark themes.

## Features

- **Responsive Design**: Adapts to mobile, tablet, and desktop screen sizes.
- **Light & Dark Mode**: Switch between themes with the selected preference saved between visits.
- **Smooth Animations**: Subtle animations and transitions throughout the site.
- **Project Cartridges**: Drag, click, or press Enter to plug a project into the console and open its page.
- **A Console You Can Turn**: A real 3D model, loaded only when someone turns it; everything else uses pictures.
- **Reduce Motion**: A switch in the footer, which follows the device setting until it is used.
- **Responsive Navigation**: Desktop navigation with a mobile-friendly hamburger menu.
- **Social Links**: Quick access to GitHub and other social profiles.
- **Contact Section**: Provides ways to get in touch.
- **Custom Graphics**: Uses SVG graphics and custom branding throughout the site.

## Tech Stack

- **HTML5**: Page structure and semantic markup
- **CSS3**: Styling, layouts, responsive design, and CSS variables
- **Vanilla JavaScript**: Interactivity, theme switching, navigation, and animations
- **three.js**: The 3D console, only while it is being turned
- **Tabler Icons**: Interface icons
- **Geist**: Primary font family

## Adding a Project

Add one entry to `javascript/project-data.js`. Its cartridge, page, and address are made from it.

## Project Structure

```text
personal-website/
├── fonts/
├── images/
│   ├── cartridges/        (renders of the console and cartridges)
│   ├── parts/             (renders of the glass buttons and header)
│   └── project screenshots
├── javascript/
│   ├── cartridges/        (the console, cartridges, and project pages)
│   ├── console/           (the 3D model, its screen, and the circuit traces)
│   ├── vendor/            (three.js)
│   ├── app.js             (theme, navigation, and motion setting)
│   ├── project-data.js    (the projects)
│   ├── project.js
│   └── theme-favicon.js
├── logo/
├── styles/
├── 404.html
├── _redirects             (old addresses, sent to the home page)
├── index.html
└── README.md
```
