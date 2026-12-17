# Pigeon of Generosity

Anthropic x Pursuit Hackathon. A sassy NYC pigeon who talks you into volunteering in Queens.

**Live:** https://anthropicxpursuithackathon.vercel.app (every push to `main` auto-deploys)

## Run locally
```
npm install
npm run dev   # http://localhost:5173
```

## What's inside
- UI rebuilt from the Figma Make prototype
- Voice: free neural voice (Piper "Ryan") in the browser, plus mic input (Chrome/Edge)
- Givebutter fundraising panel: `api/giving.ts`. Set `GIVEBUTTER_API_KEY` in `.env.local` (and in Vercel) for live data; demo data otherwise
