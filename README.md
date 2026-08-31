# FOCUS TIME

A focused productivity workspace designed to help users structure their work sessions, manage tasks, and maintain a distraction-free workflow.

**Live Demo:** [focustimeisnow.netlify.app](https://focustimeisnow.netlify.app/)

## Overview

FOCUS TIME is a modern productivity web application centered around focused work sessions and task management.

The project combines a minimal interface with interactive productivity features to create a workspace where users can organize what they need to accomplish while keeping the experience clear and distraction-free.

The interface was designed with an emphasis on visual hierarchy, usability, responsive behavior, and a cohesive interaction system.

## Features

* Focus-oriented productivity workspace
* Task and activity management
* Interactive user interface
* Responsive layout across screen sizes
* Motion-based interactions and transitions
* Reusable UI components
* Accessible interface primitives
* Modern component-driven architecture
* Client-side application with no backend dependency
* Optimized production build with Vite

## Tech Stack

### Core

* React
* TypeScript
* Vite
* Tailwind CSS

### UI & Components

* Material UI
* Radix UI
* Lucide React
* Class Variance Authority
* Tailwind Merge

### Animation & Interaction

* Motion
* Lottie / dotLottie
* Canvas Confetti

### Supporting Libraries

* React Router
* React Hook Form
* date-fns
* Recharts
* React DnD
* Sonner
* html2canvas
* html-to-image

### Tooling

* pnpm
* Vite
* PostCSS
* Tailwind CSS Vite plugin

## Project Structure

```text
focus-time/
├── guidelines/
├── public/
├── src/
│   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   └── App.tsx
│   ├── assets/
│   ├── imports/
│   ├── styles/
│   └── main.tsx
├── .gitignore
├── ATTRIBUTIONS.md
├── default_shadcn_theme.css
├── index.html
├── netlify.toml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── postcss.config.mjs
└── vite.config.ts
```

## Getting Started

### Prerequisites

Make sure you have the following installed:

* Node.js
* pnpm

### Installation

Clone the repository:

```bash
git clone https://github.com/GVPV12/focus-time.git
```

Navigate to the project directory:

```bash
cd focus-time
```

Install dependencies:

```bash
pnpm install
```

Start the development server:

```bash
pnpm dev
```

The application will be available at the local URL provided by Vite.

## Available Scripts

| Command      | Description                        |
| ------------ | ---------------------------------- |
| `pnpm dev`   | Starts the Vite development server |
| `pnpm build` | Creates the production build       |

## Design & Development

FOCUS TIME was developed with a component-based approach, separating application logic, reusable UI components, assets, and styling into dedicated areas of the project.

The visual system prioritizes:

* Clear information hierarchy
* Focused task presentation
* Consistent spacing and typography
* Responsive layouts
* Reusable interface patterns
* Purposeful motion and feedback
* Minimal visual distraction

The project also uses a combination of Material UI, Radix UI, and custom styling to create a flexible component system while maintaining a consistent visual language.

## Deployment

The production version is deployed with Netlify.

**Production:** https://focustimeisnow.netlify.app/

The repository includes a `netlify.toml` configuration for deployment settings.

## Design Source

The original interface concept was created in Figma.

**Figma Design:** [FOCUS TIME](https://www.figma.com/design/O6QCuOQuM0TBKVwOAE8oTf/FOCUS-TIME)

## Attributions

Third-party assets and resources used by the project are documented in [`ATTRIBUTIONS.md`](./ATTRIBUTIONS.md).

## Future Improvements

Potential areas for future development include:

* Persistent user data
* User accounts and authentication
* Cloud synchronization
* Productivity statistics and analytics
* Custom focus-session configurations
* Additional task organization features
* Progressive Web App support
* Improved accessibility coverage

## License

This project is intended as a personal development and design project.

Refer to the repository for the applicable licensing and attribution information.

## Author

**Grecia Valentina Valero**

Web Designer & Frontend Developer

[GitHub](https://github.com/GVPV12) · [Portfolio](https://greciavdev.netlify.app/)
