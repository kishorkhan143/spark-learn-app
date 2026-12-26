# SparkLearn
Learning app for KG to Grade 5 children. React 18, Vite, Tailwind 3, lucide-react.

## Commands
- `npm install`, then `npm run dev` to work locally
- `npm run build` outputs `dist/` (Netlify publishes this); run it after every change

## Layout
- `src/SparkLearn.jsx`: the whole app in one large file. Search for the component you need and edit only that part.
- `src/main.jsx`: entry point

## Rules
- Users are young children: keep content age-appropriate and add no ads, tracking or collection of personal data.
- Progress and settings live in localStorage, art and recordings in IndexedDB. Keep existing keys so saved data survives.
- Never hard-code or commit API keys.
- The demo logins are not real security. Do not treat the teacher area as protected.
