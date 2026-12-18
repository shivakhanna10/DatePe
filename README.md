# DatePe Photo Analyzer

DatePe is a Next.js application that evaluates dating profile photos for photographic presentation. It accepts one photo or compares three photos, provides factor-level feedback, and creates a downloadable PDF report.

The application evaluates visibility, lighting, clarity, expression, pose, background, framing, and visible editing artifacts. It does not assess attractiveness, identify people, or make relationship recommendations.

## Requirements

- Node.js 22 LTS or a compatible supported version
- npm
- A Google Gemini API key

## Setup

From the project directory:

```bash
npm install
cp .env.example .env.local
```

On Windows PowerShell, use this command instead of `cp`:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and set:

```dotenv
GEMINI_API_KEY=your_api_key
GEMINI_MODEL=gemini-3.5-flash
```

Create an API key from Google AI Studio: https://aistudio.google.com/apikey

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

Keep API keys in `.env.local` and never commit secret files. API usage depends on provider quota and pricing.

## Architecture

![alt text](diagram.svg)

### Request flow

1. The browser validates supported file type and size before upload.
2. The API route verifies the upload again and rejects files larger than 8 MB or unsupported formats.
3. Sharp verifies image metadata, handles orientation, limits processing to 40 megapixels, and normalizes the image to a maximum 1400-pixel JPEG.
4. The Gemini prompt requests photographic presentation scores and observations without identity or attractiveness judgments.
5. Zod validates the Gemini JSON response against the expected schema.
6. `lib/scoring.mjs` combines factor scores using defined weights, applies suitability and moderation rules, and creates the final report.
7. The browser shows results, ranks three-photo comparisons by rating, and generates a downloadable PDF.

### Project structure

- `app/page.tsx` - client UI, photo selection, three-photo ranking, and report download
- `app/api/analyze/route.ts` - upload validation, image processing, and API orchestration
- `lib/vision.ts` - Gemini API request, prompt, timeout handling, and response validation
- `lib/scoring.mjs` - factor labels, weights, deterministic calculations, and suitability rules
- `tests/scoring.test.mjs` - unit coverage for scoring behavior
- `app/globals.css` - application layout and visual styles

### Scoring model

The scoring module uses weighted factor scores and independent rule checks:

- Face visibility: 20%
- Lighting: 15%
- Clarity: 15%
- Expression: 12%
- Pose: 12%
- Framing: 12%
- Background: 8%
- Natural presentation: 6%


## Testing

Run dependency-free scoring tests:

```bash
npm test
```

Create a production build:

```bash
npm run build
```
