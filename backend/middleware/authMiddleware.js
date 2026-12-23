import jwt from "jsonwebtoken";
import TokenBlacklist from "../models/TokenBlacklist.js";
import { isDemoModeEnabled } from "../utils/demoMode.js";

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized, no token" });
    }

    const token = authHeader.split(" ")[1];

    // 🚫 Check blacklist
    const blacklisted = await TokenBlacklist.findOne({ token });
    if (blacklisted) {
      return res.status(401).json({ message: "Token expired. Please login again." });
    }

    // ✅ Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.isDemo && !isDemoModeEnabled()) {
      return res.status(403).json({ message: "Demo mode is disabled in this environment." });
    }

    req.user = {
      ...decoded,
      isDemo: Boolean(decoded.isDemo),
    };

    next();
  } catch (error) {
    return res.status(401).json({ message: "Not authorized" });
  }
};
