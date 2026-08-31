<div align="center">

# FOCUS TIME

### A focused productivity workspace for better work sessions and task management.

A modern, gamified productivity web application designed to help you organize tasks, structure focused work sessions, and build a more intentional workflow.

<br>

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Focus%20Time-7C3AED?style=for-the-badge\&logo=netlify\&logoColor=white)](https://focustimeisnow.netlify.app/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square\&logo=react\&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square\&logo=typescript\&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7.x-646CFF?style=flat-square\&logo=vite\&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4.x-06B6D4?style=flat-square\&logo=tailwindcss\&logoColor=white)](https://tailwindcss.com/)
[![pnpm](https://img.shields.io/badge/pnpm-10.x-F69220?style=flat-square\&logo=pnpm\&logoColor=white)](https://pnpm.io/)
[![License](https://img.shields.io/badge/License-PolyForm%20Noncommercial-7C3AED?style=flat-square)](./licence)

<br>

**[Live Demo →](https://focustimeisnow.netlify.app/)**

</div>

---

## Overview

**FOCUS TIME** is a modern productivity workspace centered around focused work sessions and task management.

The application combines a clean, distraction-conscious interface with interactive components, responsive layouts, gamified elements, and purposeful motion to create a more engaging way to organize work and maintain focus.

The project was designed in **Figma** and translated into a responsive React application using a component-driven architecture with an emphasis on reusable UI, responsive design, and maintainable frontend development.

---

## Features

* **Focus-oriented workspace** — Designed around intentional, distraction-free work sessions.
* **Task management** — Organize activities and keep track of what needs to be done.
* **Focused work sessions** — Structure your time around dedicated periods of focused work.
* **Gamified experience** — Productivity features are presented through an engaging and interactive interface.
* **Motion and interactions** — Purposeful animations and transitions provide visual feedback without overwhelming the experience.
* **Responsive design** — Adapted for different screen sizes and modern devices.
* **Reusable components** — Built with a modular component architecture for easier maintenance and extension.
* **Accessible UI primitives** — Uses accessible component foundations where appropriate.
* **Data visualization** — Charts and visual feedback support productivity-related information.
* **Drag and drop interactions** — Interactive task organization using React DnD.
* **Client-side application architecture** — Designed as a modern frontend application.
* **Production-ready build** — Uses Vite for an optimized production workflow.
* **Netlify deployment** — Includes deployment configuration through `netlify.toml`.

---

## Live Demo

Experience the application:

**[focustimeisnow.netlify.app](https://focustimeisnow.netlify.app/)**

---

## Design

FOCUS TIME was originally designed in **Figma** before being translated into a responsive React application.

The design direction focuses on creating a productivity environment that feels structured without becoming visually overwhelming.

### Design Principles

* Clear visual hierarchy
* Focused task presentation
* Minimal visual distraction
* Consistent spacing and typography
* Responsive behavior
* Purposeful motion
* Interactive feedback
* Reusable interface patterns
* Gamified productivity

The interface is intentionally designed to keep the user's attention on the current task rather than introducing unnecessary visual noise.

Animations and interactive elements are used primarily to communicate state, reinforce actions, and make the experience feel responsive.

### Figma Design

**[View the Figma Design →](https://www.figma.com/)**

---

## Tech Stack

| Category        | Technology                 |
| --------------- | -------------------------- |
| Framework       | React                      |
| Language        | TypeScript                 |
| Build Tool      | Vite                       |
| Styling         | Tailwind CSS               |
| UI Components   | Material UI, Radix UI      |
| Icons           | Lucide React               |
| Animation       | Motion, Lottie / dotLottie |
| Routing         | React Router               |
| Forms           | React Hook Form            |
| Charts          | Recharts                   |
| Drag and Drop   | React DnD                  |
| Package Manager | pnpm                       |
| Deployment      | Netlify                    |

---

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
├── ATTRIBUTIONS.md
├── PROMPT_CLAUDE_CODE_FOCUS_TIME.md
├── README.md
├── default_shadcn_theme.css
├── index.html
├── licence
├── netlify.toml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── postcss.config.mjs
└── vite.config.ts
```

---

## Getting Started

### Prerequisites

Make sure you have the following installed:

* [Node.js](https://nodejs.org/)
* [pnpm](https://pnpm.io/)

### Clone the Repository

```bash
git clone https://github.com/GVPV12/focus-time.git
cd focus-time
```

### Install Dependencies

```bash
pnpm install
```

### Start the Development Server

```bash
pnpm dev
```

Vite will provide the local development URL in your terminal.

### Create a Production Build

```bash
pnpm build
```

---

## Development Workflow

A typical development workflow looks like:

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Create production build
pnpm build
```

Before submitting a contribution, make sure the project builds successfully and that your changes have been tested locally.

---

## Contributing

FOCUS TIME is publicly available for **non-commercial collaboration, experimentation, learning, and improvement**.

Contributions are welcome as long as they respect the project's license and attribution requirements.

### Contribution Workflow

1. Fork the repository.
2. Create a dedicated branch for your changes.
3. Make your changes.
4. Test the application locally.
5. Make sure the production build succeeds.
6. Commit your changes with a clear message.
7. Push your branch.
8. Open a pull request describing your changes.

### Create a Branch

```bash
git checkout -b feature/your-feature
```

### Commit Your Changes

```bash
git add .
git commit -m "feat: describe your change"
```

### Push Your Branch

```bash
git push origin feature/your-feature
```

Then open a pull request on GitHub.

### Feature Proposals

For larger changes, new functionality, or architectural modifications, opening an issue before implementing the feature is recommended.

This helps discuss the proposed change and avoid duplicated work.

---

## License

FOCUS TIME is licensed under the **PolyForm Noncommercial License 1.0.0**.

You are permitted to:

* Access the source code
* Study the implementation
* Clone the repository
* Fork the project
* Modify the project
* Create derivative works
* Submit improvements and contributions

These permissions are intended for **non-commercial purposes**.

### Commercial Use

Commercial use of the project or derivative works is **not permitted without separate permission from the copyright holder**.

This includes using the project, modified versions, or derivative versions as part of:

* A commercial product
* A paid application
* A SaaS product
* A commercial service
* A product offered for sale
* Any other commercial offering

For commercial licensing or permission, please contact the copyright holder.

See [`licence`](./licence) for the complete license terms.

---

## Attributions

Third-party assets, libraries, and resources used by the project are documented in:

[`ATTRIBUTIONS.md`](./ATTRIBUTIONS.md)

Please review the attribution requirements before redistributing modified versions of the project.

---

## Author

<div align="center">

### Grecia Valentina Valero

**Web Designer & Frontend Developer**

Building thoughtful digital experiences through design, frontend development, and interactive interfaces.

[![Website](https://img.shields.io/badge/Website-grevaleart.com-7C3AED?style=flat-square\&logo=googlechrome\&logoColor=white)](https://grevaleart.com/)
[![Contra](https://img.shields.io/badge/Contra-Grecia%20Valentina-181717?style=flat-square\&logo=contra\&logoColor=white)](https://contra.com/greciavalentina_/work?r=greciavalentina_)
[![GitHub](https://img.shields.io/badge/GitHub-GVPV12-181717?style=flat-square\&logo=github\&logoColor=white)](https://github.com/GVPV12)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Grecia%20Valentina%20Valero-0A66C2?style=flat-square\&logo=linkedin\&logoColor=white)](https://www.linkedin.com/in/grecia-valentina-valero/)

</div>

---

<div align="center">

**Focus less on distractions. Spend more time doing what matters.**

**[Try FOCUS TIME →](https://focustimeisnow.netlify.app/)**

</div>
