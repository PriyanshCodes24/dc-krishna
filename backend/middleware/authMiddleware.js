// middleware/authMiddleware.js
const crypto = require("crypto");

const PUBLIC_PATHS = [
  "/auth/login",
  "/auth/check-plot",
  "/auth/setup-password",
  "/auth/request-reset",
  "/auth/verify-pin",
  "/auth/plot-list",
];

const TOKEN_SECRET =
  process.env.JWT_SECRET || process.env.ADMIN_PIN || "dc-krishna-secret";

function verifyResidentToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (!decoded.plotNo || (decoded.exp && decoded.exp <= Date.now())) {
      return null;
    }

    return decoded; // { plotNo, exp }
  } catch {
    return null;
  }
}

const authMiddleware = (req, res, next) => {
  if (PUBLIC_PATHS.includes(req.path)) {
    return next();
  }

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  const token = authHeader.split(" ")[1];
  const decoded = verifyResidentToken(token);

  if (!decoded) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  req.user = decoded; // { plotNo, exp }
  next();
};

module.exports = { authMiddleware, verifyResidentToken };
