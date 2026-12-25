// Each project becomes a cartridge on the home page (cartridges/main.js).
// SOFTWARE PROJECTS
// Leave `url` out (or null) for projects with no public link.
const softwareProjects = [
  {
    title: "Buckets",
    description: "Buckets is a basketball scoreboard app for tracking games, scores, stats, and game history with a clean interface.",
    image: "/images/buckets.webp",
    imageAlt: "Screenshots of Buckets app",
    url: "https://github.com/Cubepad/buckets", 
    tech: ["Kotlin", "Jetpack Compose", "Material 3", "Room"]
  },
  {
    title: "Cubepad",
    description: "Cubepad is a comprehensive guide designed to teach people how to solve the cube in a clear, engaging way, with interactive tutorials.",
    image: "/images/cubepad2.webp",
    imageAlt: "Screenshot of Cubepad website homepage",
    url: "https://cubepad.pages.dev",
    tech: ["TypeScript", "React.js", "Cubing.js", "Mantine UI Library"]
  },
  {
    title: "Neatly",
    description: "Neatly is a private, offline-first Android notes app that keeps encrypted notes, checklists, photos, and reminders in one place.",
    image: "/images/neatly.webp",
    imageAlt: "Screenshots of Neatly app",
    url: "https://github.com/Cubepad/neatly-android",
    tech: ["Kotlin", "Jetpack Compose", "Material 3 Expressive", "Room"]
  },
  {
    title: "Hammock",
    description: "Hammock is an Android app for keeping track of the movies, TV shows, games, and books you want to get to, with no account needed.",
    image: "/images/hammock.webp",
    imageAlt: "Screenshots of Hammock app",
    url: "https://github.com/Cubepad/Hammock",
    tech: ["Kotlin", "Jetpack Compose", "Material 3 Expressive", "Room"]
  },
  {
    title: "Pivot",
    description: "Pivot is a fast Windows app for exploring NBA stats, with live scores, player comparisons, and every season back to 1946.",
    image: "/images/pivot.webp",
    imageAlt: "Screenshots of Pivot app",
    url: "https://github.com/Cubepad/pivot",
    tech: ["C#", ".NET 10", "WinUI 3", "SQLite"]
  }
];

// HARDWARE PROJECTS — cartridges in the other colour.
// `images[0]` is used on the cartridge; all of `images` are shown on its page.
// Add `hidden: true` to keep a project here without showing it. While every project
// is hidden, a single "Coming soon" cartridge stands in for them.
const hardwareProjects = {
  "arduino-1": {
    hidden: true, // placeholder; remove this line to show it
    title: "Mini Game Console",
    description: "A small game console powered by an esp32-s3 mini and a 2 inch display to play simple games in a portable way.",
    tech: ["ESP32-S3", "C++"],
    images: [
      "/images/cubepad2.webp",
      "/images/cubepad2.webp",
      "/images/cubepad2.webp",
      "/images/cubepad2.webp"
    ]
  }
  // add more hardware projects here with a new key, e.g. "arduino-2": { ... }
};
