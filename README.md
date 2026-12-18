# DatePe Photo Analyzer

## Windows setup

Install Node.js 22 LTS (or a supported newer version). Extract the ZIP to D:\ so the project is D:\datepe-photo-analyzer. In PowerShell:

```powershell
cd D:\datepe-photo-analyzer
npm install
Copy-Item .env.example .env.local
notepad .env.local
npm run dev
```

Create a Gemini API key at https://aistudio.google.com/apikey and paste it after GEMINI_API_KEY=. Save the file and restart the server if necessary. Open http://localhost:3000. Model can be changed in .env.local if unavailable. API usage is subject to provider quotas and pricing. Never commit the key.

## Architecture

Browser -> multipart POST /api/analyze -> Sharp validates and normalizes image -> Gemini returns factor scores and observations -> Zod validates JSON -> deterministic weighted score and suitability rules -> report UI. Three-photo mode calls the same endpoint for each photo and sorts by rating. Failed analyses are shown separately. No database or login. Photos are transmitted to Gemini; the application does not persist them. Use consenting adults' photos for testing.

## Scoring notes for development

Weights and thresholds are initial engineering heuristics, not empirically calibrated predictions of matches. Face visibility has the largest weight because a main profile image should communicate its subject clearly. Lighting and clarity measure photographic quality; expression, pose, framing and background measure presentation. Natural presentation refers to visible editing artifacts, not proof of authenticity or recency. Resolution caps and moderation/visibility rules are independent of the model's numerical ratings. A score of 7 is the initial suitability threshold. No facial identification or attractiveness scoring. The model can still make mistakes or exhibit bias; test diverse photos and revise the rubric based on evidence. Research and validate these choices before the interview; the assignment requires research and a personally written final write-up.

## Testing

`npm test` runs dependency-free scoring tests. `npm run build` checks the Next.js production build after installing dependencies. Manually test valid JPG/PNG/WebP, invalid files, low resolution, group photo, obscured face, missing API key, quota errors, three-photo ranking, mobile layout and report download. No real Gemini call or production build was verified in the creation environment because dependencies and API credentials were unavailable.

## Submission

Record a real successful analysis and download its text report. Write your own 1–2 page submission without AI, as required by the assignment. Keep source ready for the live interview. This README is technical setup documentation, not the final submission write-up.
