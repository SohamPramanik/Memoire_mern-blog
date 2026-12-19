const { isObjectIdOrHexString } = require("mongoose");

function validateBody(req, res, next) {
  const body = req.body ?? {};
  if (Array.isArray(body) || typeof body !== "object") {
    return res.status(400).json({ message: "Expected a form or JSON object." });
  }
  for (const [key, value] of Object.entries(body)) {
    if (
      ["isPublic", "isStandalone", "removeMedia", "removeAvatar"].includes(
        key,
      ) &&
      typeof value === "boolean"
    )
      continue;
    if (["journeyId", "parentComment"].includes(key) && value === null)
      continue;
    if (typeof value !== "string" || key.startsWith("$") || key.includes(".")) {
      return res.status(400).json({ message: "Invalid form field." });
    }
  }
  if (
    body.isPublic !== undefined &&
    ![true, false, "true", "false"].includes(body.isPublic)
  ) {
    return res.status(400).json({ message: "Invalid journey visibility." });
  }
  if (
    body.privacy !== undefined &&
    !["public", "private", "followers"].includes(body.privacy)
  ) {
    return res.status(400).json({ message: "Invalid moment visibility." });
  }
  if (
    body.journeyId &&
    !["null", "undefined"].includes(body.journeyId) &&
    !isObjectIdOrHexString(body.journeyId)
  ) {
    return res.status(400).json({ message: "Invalid journey ID." });
  }
  req.body = body;
  next();
}

module.exports = validateBody;
