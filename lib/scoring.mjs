export const weights = {
  visibility: 20,
  lighting: 15,
  clarity: 15,
  expression: 15,
  pose: 10,
  background: 10,
  framing: 10,
  natural: 5,
};
export const labels = {
  visibility: "Face visibility",
  lighting: "Lighting",
  clarity: "Clarity & resolution",
  expression: "Expression & engagement",
  pose: "Pose & composition",
  background: "Background",
  framing: "Framing",
  natural: "Natural presentation",
};
// Scores describe the photograph, not the person. Technical checks can cap clarity.
export function scorePhoto(analysis, width, height) {
  const factors = Object.fromEntries(
    Object.keys(weights).map((key) => {
      const value = analysis.factors[key];
      if (!Number.isFinite(value) || value < 0 || value > 10)
        throw new Error("Invalid factor score");
      return [key, value];
    }),
  );
  const notes = [];
  if (Math.min(width, height) < 400) {
    factors.clarity = Math.min(factors.clarity, 4);
    notes.push("Low pixel dimensions limit the clarity score.");
  } else if (Math.min(width, height) < 720) {
    factors.clarity = Math.min(factors.clarity, 7);
    notes.push("Moderate pixel dimensions limit the clarity score.");
  }
  if (analysis.faceCount === 0) {
    factors.visibility = 0;
    notes.push("No visible face detected.");
  }
  if (analysis.obscured) {
    factors.visibility = Math.min(factors.visibility, 4);
    notes.push("Face is substantially obscured.");
  }
  const rating =
    Math.round(
      Object.entries(weights).reduce(
        (sum, [key, weight]) => sum + (factors[key] * weight) / 100,
        0,
      ) * 10,
    ) / 10;
  const blocked =
    analysis.safety !== "clear" ||
    analysis.faceCount !== 1 ||
    analysis.obscured ||
    factors.visibility < 4;
  if (analysis.faceCount > 1)
    notes.push("Multiple faces make the main profile subject ambiguous.");
  if (analysis.safety !== "clear")
    notes.push("Moderation concern or uncertainty: review before use.");
  const suitable = !blocked && rating >= 7;
  return {
    rating,
    suitable,
    verdict: suitable
      ? "Suitable for your profile"
      : "Not recommended for your profile",
    factors,
    notes,
    width,
    height,
    strengths: analysis.strengths,
    weaknesses: analysis.weaknesses,
    improvements: analysis.improvements,
    summary: analysis.summary,
  };
}
