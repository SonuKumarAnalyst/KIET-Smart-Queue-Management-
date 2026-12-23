import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import {
  seedDemoData,
  resetDemoData,
  reseedDemoData,
} from "../services/demoSeed.service.js";

dotenv.config();

const action = (process.argv[2] || "seed").toLowerCase();

const run = async () => {
  try {
    await connectDB();

    if (action === "reset") {
      const res = await resetDemoData();
      console.log("✅ Demo data reset complete (non-demo records untouched):");
      console.table(res.deleted);
    } else if (action === "reseed") {
      const res = await reseedDemoData();
      console.log("✅ Demo data reseeded cleanly:");
      console.table(res.counts);
      printLocalAccountGuide();
    } else {
      const res = await seedDemoData();
      console.log("✅ Demo data seeded (idempotent):");
      console.table(res.counts);
      printLocalAccountGuide();
    }
  } catch (error) {
    console.error("❌ Demo seed script failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

function printLocalAccountGuide() {
  console.log("\n📋 Local Demo Accounts (ensure DEMO_MODE=true in backend/.env):");
  console.log("   • Demo Student : demo.student@campusflow.local");
  console.log("   • Demo Staff   : demo.staff@campusflow.local (Accounts & Finance)");
  console.log("   • Demo Staff 2 : demo.staff.exam@campusflow.local (Examination Dept)");
  console.log("   • Demo Staff 3 : demo.staff.academic@campusflow.local (Academic Admin)");
  console.log("   • Demo Admin   : demo.admin@campusflow.local");
  console.log(
    "   • Password     : Set via DEMO_DEFAULT_PASSWORD (or role-specific DEMO_*_PASSWORD) in backend/.env (local dev default: CampusFlow@Demo2026)\n"
  );
}

run();
