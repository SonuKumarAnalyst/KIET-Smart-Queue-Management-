import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import Department from "../models/Department.js";
import Queue from "../models/Queue.js";
import SupportRequest from "../models/SupportRequest.js";
import Ticket from "../models/Ticket.js";
import AuditLog from "../models/AuditLog.js";

const PRIVATE_DOCS_DIR = path.resolve(process.cwd(), "private_storage", "documents");
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

const daysAgo = (days, hourOffset = 11) => {
  const d = new Date(Date.now() - days * MS_PER_DAY);
  d.setHours(hourOffset, 15, 0, 0);
  return d;
};

/**
 * Generates a minimal valid synthetic PDF buffer containing only non-personal demo text.
 */
const buildSyntheticPdfBuffer = (title) => {
  const safe = String(title).replace(/[()\\]/g, "");
  const content = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${65 + safe.length} >> stream
BT /F1 14 Tf 72 720 Td (KIET CampusFlow Demo Sample Document: ${safe}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000380 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
450
%%EOF`;
  return Buffer.from(content, "utf8");
};

const ensureSyntheticDemoPdfs = () => {
  fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
  const files = [
    { key: "demo-fee-receipt.pdf", title: "Semester Tuition Fee Payment Receipt" },
    { key: "demo-student-id.pdf", title: "KIET Student Identification Copy" },
    { key: "demo-blurry-scan.pdf", title: "Internship Purpose Supporting Letter" },
  ];
  const written = {};
  for (const f of files) {
    const fullPath = path.join(PRIVATE_DOCS_DIR, f.key);
    const buf = buildSyntheticPdfBuffer(f.title);
    fs.writeFileSync(fullPath, buf);
    written[f.key] = buf.length;
  }
  return written;
};

const cleanupSyntheticDemoPdfs = () => {
  if (!fs.existsSync(PRIVATE_DOCS_DIR)) return 0;
  let removed = 0;
  for (const name of fs.readdirSync(PRIVATE_DOCS_DIR)) {
    if (name.startsWith("demo-") && name.endsWith(".pdf")) {
      try {
        fs.unlinkSync(path.join(PRIVATE_DOCS_DIR, name));
        removed += 1;
      } catch {
        // Ignore individual cleanup error
      }
    }
  }
  return removed;
};

const getDemoCredentialsConfig = () => {
  const defaultPwd = process.env.DEMO_DEFAULT_PASSWORD || "CampusFlow@Demo2026";
  return {
    student: {
      fixedId: "65f000000000000000000101",
      demoKey: "demo_user_student",
      fullName: "Aarav Verma",
      email: "demo.student@campusflow.local",
      password: process.env.DEMO_STUDENT_PASSWORD || defaultPwd,
      role: "student",
    },
    student2: {
      fixedId: "65f000000000000000000102",
      demoKey: "demo_user_student_2",
      fullName: "Ananya Sharma",
      email: "demo.student2@campusflow.local",
      password: process.env.DEMO_STUDENT_PASSWORD || defaultPwd,
      role: "student",
    },
    staffAccounts: {
      fixedId: "65f000000000000000000103",
      demoKey: "demo_user_staff_accounts",
      fullName: "Priya Nair",
      email: "demo.staff@campusflow.local",
      password: process.env.DEMO_STAFF_PASSWORD || defaultPwd,
      role: "staff",
      deptDemoKey: "demo_dept_accounts",
    },
    staffExam: {
      fixedId: "65f000000000000000000104",
      demoKey: "demo_user_staff_exam",
      fullName: "Rajesh Mehta",
      email: "demo.staff.exam@campusflow.local",
      password: process.env.DEMO_STAFF_PASSWORD || defaultPwd,
      role: "staff",
      deptDemoKey: "demo_dept_exam",
    },
    staffAcademic: {
      fixedId: "65f000000000000000000105",
      demoKey: "demo_user_staff_academic",
      fullName: "Neha Gupta",
      email: "demo.staff.academic@campusflow.local",
      password: process.env.DEMO_STAFF_PASSWORD || defaultPwd,
      role: "staff",
      deptDemoKey: "demo_dept_academic",
    },
    admin: {
      fixedId: "65f000000000000000000106",
      demoKey: "demo_user_admin",
      fullName: "Dr. Vikram Singh",
      email: "demo.admin@campusflow.local",
      password: process.env.DEMO_ADMIN_PASSWORD || defaultPwd,
      role: "admin",
    },
  };
};

const buildDemoDepartmentsSpec = (adminId) => {
  const defaultSchedule = {
    timezone: "Asia/Kolkata",
    workingDays: [1, 2, 3, 4, 5],
    openTime: "09:30",
    closeTime: "16:30",
    breakStart: "13:00",
    breakEnd: "13:45",
  };

  const makeDoc = (name, description, mandatory = true, allowDigitalUpload = true) => ({
    name,
    description,
    mandatory,
    allowDigitalUpload,
    acceptedFormats: ["pdf", "jpg", "jpeg", "png"],
    maxSizeMB: 5,
    instructions: "Upload a clear, readable PDF or image scan.",
    requiresVerification: true,
  });

  const makeAvail = (status, note = "", expectedReopenAt = null) => ({
    status,
    isManualOverride: status !== "not-updated",
    operationalNote: note,
    expectedReopenAt,
    maxCapacity: 30,
    lastUpdatedAt: status === "not-updated" ? null : daysAgo(0, 9),
    updatedBy: status === "not-updated" ? null : adminId,
    updatedByName: status === "not-updated" ? "" : "Department Operations",
  });

  const makeHistory = (entries) =>
    entries.map((e) => ({
      previousStatus: e.from,
      newStatus: e.to,
      operationalNote: e.note,
      changedBy: adminId,
      changedByName: "Department Operations",
      changedAt: daysAgo(e.daysAgo, 10),
    }));

  return [
    {
      demoKey: "demo_dept_exam",
      name: "Examination Department",
      description:
        "Handles marksheet corrections, examination forms, result verification, and revaluation enquiries.",
      location: { x: 24, y: 34 },
      services: [
        {
          name: "Marksheet Correction",
          shortDescription: "Request correction of name, subject code, or grade print errors on marksheets.",
          detailedDescription:
            "Submit a marksheet correction request with supporting ID and copy of the original marksheet.",
          category: "academic",
          requiredDocuments: ["College ID Card", "Copy of Existing Marksheet", "Correction Application Form"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card for identity verification.", true, true),
            makeDoc("Copy of Existing Marksheet", "Scan highlighting the printed discrepancy.", true, true),
            makeDoc("Correction Application Form", "Signed request form (optional for initial review).", false, true),
          ],
          eligibility: "Enrolled students with issued semester marksheets.",
          instructions: [
            "Verify the discrepancy against your ERP grade card.",
            "Upload your College ID Card and marksheet copy.",
            "Track verification progress via your CampusFlow reference ID.",
          ],
          estimatedDuration: 15,
          location: "Block A, Room 104",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-exam@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "documents",
          supportsAppointment: true,
          availability: makeAvail("available", "Counter open for marksheet queries."),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "busy", to: "available", note: "Morning rush cleared", daysAgo: 4 },
          ]),
        },
        {
          name: "Examination Form Assistance",
          shortDescription: "Resolve semester examination form submission, subject mapping, or admit card issues.",
          detailedDescription:
            "Assistance for students facing exam form lockouts, elective mismatches, or hall ticket download issues.",
          category: "academic",
          requiredDocuments: ["College ID Card", "Fee Clearance Slip"],
          documentRequirements: [
            makeDoc("College ID Card", "Student identification card.", true, true),
            makeDoc("Fee Clearance Slip", "Proof of semester fee clearance if prompted.", false, true),
          ],
          eligibility: "All active students during exam registration windows.",
          instructions: [
            "Check your ERP exam form portal for error messages.",
            "Submit a request or join the Examination counter queue.",
          ],
          estimatedDuration: 10,
          location: "Block A, Counter 2",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-exam@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "term-registration",
          supportsAppointment: true,
          availability: makeAvail("busy", "High volume during pre-exam week."),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "available", to: "busy", note: "Exam form deadline surge", daysAgo: 2 },
            { from: "busy", to: "temporarily-unavailable", note: "Server sync pause", daysAgo: 9 },
            { from: "temporarily-unavailable", to: "available", note: "Resumed normal operations", daysAgo: 8 },
          ]),
        },
        {
          name: "Result Verification",
          shortDescription: "Official verification of declared semester results and grade transcripts.",
          detailedDescription: "Verify declared exam results for scholarships, internships, or academic progression.",
          category: "academic",
          requiredDocuments: ["College ID Card", "ERP Result Printout"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card.", true, true),
            makeDoc("ERP Result Printout", "Downloaded semester result copy.", true, true),
          ],
          eligibility: "Students with declared semester results.",
          instructions: [
            "Download your provisional result from the ERP portal.",
            "Upload both documents and await staff confirmation.",
          ],
          estimatedDuration: 12,
          location: "Block A, Room 106",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-exam@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "documents",
          supportsAppointment: false,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Revaluation Enquiry",
          shortDescription: "Enquire about answer-script scrutiny, challenge evaluation dates, and status.",
          detailedDescription: "Guidance on revaluation eligibility, timelines, and fee confirmation.",
          category: "academic",
          requiredDocuments: ["College ID Card", "Revaluation Fee Receipt"],
          documentRequirements: [
            makeDoc("College ID Card", "Student ID card.", true, true),
            makeDoc("Revaluation Fee Receipt", "Payment confirmation if already applied.", false, true),
          ],
          eligibility: "Students within the announced post-result scrutiny window.",
          instructions: ["Confirm subject codes before visiting or submitting your enquiry."],
          estimatedDuration: 10,
          location: "Block A, Counter 4",
          operatingHours: "Mon–Fri, 10:00–16:00",
          contactInfo: "demo-exam@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("limited-capacity", "Only 1 scrutiny officer at counter today."),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "available", to: "limited-capacity", note: "Reduced counter staffing", daysAgo: 1 },
          ]),
        },
      ],
    },
    {
      demoKey: "demo_dept_accounts",
      name: "Accounts and Finance",
      description:
        "Manages student tuition fee payments, official fee receipts, ledger reconciliation, and scholarship fee enquiries.",
      location: { x: 48, y: 28 },
      services: [
        {
          name: "Fee Payment Assistance",
          shortDescription: "Resolve failed online fee transactions, challan mismatches, and ledger updates.",
          detailedDescription:
            "Get help reconciling NEFT/UPI/card tuition payments and clearing ERP fee holds.",
          category: "accounts",
          requiredDocuments: ["College ID Card", "Bank Transaction Receipt"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card.", true, true),
            makeDoc("Bank Transaction Receipt", "UTR or transaction confirmation screenshot/PDF.", true, true),
          ],
          eligibility: "All enrolled students.",
          instructions: [
            "Keep your UTR/transaction reference number ready.",
            "Upload the payment confirmation for faster ledger reconciliation.",
          ],
          estimatedDuration: 12,
          location: "Admin Block, Ground Floor Counter 1",
          operatingHours: "Mon–Fri, 09:30–16:00",
          contactInfo: "demo-accounts@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "erp",
          supportsAppointment: true,
          availability: makeAvail("busy", "Peak semester fee payment week."),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "available", to: "busy", note: "High student footfall", daysAgo: 3 },
          ]),
        },
        {
          name: "Fee Receipt Request",
          shortDescription: "Request stamped or duplicate semester tuition fee receipts for loans or reimbursement.",
          detailedDescription:
            "Obtain official verified fee receipts for education loans, scholarships, or personal records.",
          category: "accounts",
          requiredDocuments: ["College ID Card", "Fee Payment Proof"],
          documentRequirements: [
            makeDoc("College ID Card", "Student ID card.", true, true),
            makeDoc("Fee Payment Proof", "Online payment slip or challan copy.", true, true),
          ],
          eligibility: "Students who have completed semester fee payment.",
          instructions: [
            "Upload your payment confirmation PDF.",
            "Staff will verify the ledger entry and notify you when the receipt is ready.",
          ],
          estimatedDuration: 10,
          location: "Admin Block, Ground Floor Counter 2",
          operatingHours: "Mon–Fri, 09:30–16:00",
          contactInfo: "demo-accounts@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "documents",
          supportsAppointment: true,
          availability: makeAvail("available", "Receipts being processed normally."),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Scholarship Fee Enquiry",
          shortDescription: "Enquire about scholarship fee adjustments, disbursement status, and reimbursement letters.",
          detailedDescription:
            "Check scholarship adjustment entries on your student fee ledger and required verification forms.",
          category: "accounts",
          requiredDocuments: ["College ID Card", "Scholarship Sanction Copy"],
          documentRequirements: [
            makeDoc("College ID Card", "Student ID card.", true, true),
            makeDoc("Scholarship Sanction Copy", "Sanction letter or portal status printout.", true, true),
          ],
          eligibility: "Students eligible for institutional or government scholarships.",
          instructions: ["Attach your scholarship application ID and sanction copy if available."],
          estimatedDuration: 15,
          location: "Admin Block, Room 12",
          operatingHours: "Mon–Fri, 10:00–15:30",
          contactInfo: "demo-accounts@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail(
            "temporarily-unavailable",
            "Scholarship audit reconciliation in progress; digital requests remain open.",
            new Date(Date.now() + 3 * MS_PER_HOUR)
          ),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "available", to: "temporarily-unavailable", note: "Quarterly scholarship audit", daysAgo: 12 },
            { from: "temporarily-unavailable", to: "available", note: "Audit completed", daysAgo: 11 },
            { from: "available", to: "temporarily-unavailable", note: "Bank reconciliation window", daysAgo: 0 },
          ]),
        },
      ],
    },
    {
      demoKey: "demo_dept_academic",
      name: "Academic Administration",
      description:
        "Issues bonafide certificates, academic document verification, and student record corrections.",
      location: { x: 70, y: 38 },
      services: [
        {
          name: "Bonafide Certificate",
          shortDescription: "Apply for an official bonafide student certificate for passport, bank, or internship use.",
          detailedDescription:
            "Verified bonafide certificate confirming current enrolment, programme, and academic session.",
          category: "documents",
          requiredDocuments: ["College ID Card", "Purpose Supporting Letter"],
          documentRequirements: [
            makeDoc("College ID Card", "Clear copy of valid KIET Student ID card.", true, true),
            makeDoc("Purpose Supporting Letter", "Internship/passport/bank request letter.", true, true),
          ],
          eligibility: "Active enrolled students in good standing.",
          instructions: [
            "Upload your Student ID Card and purpose letter.",
            "Wait for staff verification before visiting Counter 3 to collect the stamped certificate.",
          ],
          estimatedDuration: 10,
          location: "Admin Block, First Floor Counter 3",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-academic@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "documents",
          supportsAppointment: true,
          availability: makeAvail("available", "Bonafide collection desk open."),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Document Verification",
          shortDescription: "Verify original academic certificates, migration documents, and enrolment records.",
          detailedDescription:
            "In-person and digital pre-verification of admission and academic certificates.",
          category: "documents",
          requiredDocuments: ["College ID Card", "Document to be Verified"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card.", true, true),
            makeDoc("Document to be Verified", "PDF scan of the academic document.", true, true),
          ],
          eligibility: "All enrolled and graduating students.",
          instructions: [
            "Upload scans for pre-check before bringing originals.",
            "Bring original copies only when status changes to Visit Required.",
          ],
          estimatedDuration: 12,
          location: "Admin Block, Room 204",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-academic@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "documents",
          supportsAppointment: true,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Student Record Correction",
          shortDescription: "Update spelling of name, parent details, address, or phone number in university records.",
          detailedDescription:
            "Submit verified proof to correct personal details in the academic ERP profile.",
          category: "academic",
          requiredDocuments: ["College ID Card", "Government Photo ID / 10th Marksheet"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card.", true, true),
            makeDoc("Government Photo ID / 10th Marksheet", "Official proof of correct spelling.", true, true),
          ],
          eligibility: "All active students.",
          instructions: ["Clearly mention the incorrect value and the corrected value in your request."],
          estimatedDuration: 15,
          location: "Admin Block, Room 206",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-academic@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "erp",
          supportsAppointment: false,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
      ],
    },
    {
      demoKey: "demo_dept_placement",
      name: "Training and Placement",
      description:
        "Supports placement portal registration, internship NOCs, and campus recruitment enquiries.",
      location: { x: 32, y: 68 },
      services: [
        {
          name: "Placement Registration Assistance",
          shortDescription: "Help with placement portal onboarding, resume approval, and eligibility checks.",
          detailedDescription: "Resolve placement registration issues and update academic eligibility profiles.",
          category: "academic",
          requiredDocuments: ["College ID Card", "Updated Resume (PDF)"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card.", true, true),
            makeDoc("Updated Resume (PDF)", "Latest formatted resume.", true, true),
          ],
          eligibility: "Pre-final and final-year students.",
          instructions: ["Ensure your CGPA and active backlog details match your ERP record."],
          estimatedDuration: 10,
          location: "CRPC Wing, Room 110",
          operatingHours: "Mon–Fri, 09:30–17:00",
          contactInfo: "demo-placement@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "erp",
          supportsAppointment: true,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Internship Documentation",
          shortDescription: "Request internship NOC, training letters, and company verification forms.",
          detailedDescription: "Issue official internship NOCs and verify company offer letters.",
          category: "academic",
          requiredDocuments: ["College ID Card", "Internship Offer Letter"],
          documentRequirements: [
            makeDoc("College ID Card", "Valid student ID card.", true, true),
            makeDoc("Internship Offer Letter", "Company offer letter stating dates and role.", true, true),
          ],
          eligibility: "Students with confirmed internship offers.",
          instructions: ["Upload your offer letter with organization name, duration, and HR contact."],
          estimatedDuration: 15,
          location: "CRPC Wing, Room 112",
          operatingHours: "Mon–Fri, 09:30–17:00",
          contactInfo: "demo-placement@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "documents",
          supportsAppointment: false,
          availability: makeAvail("limited-capacity", "Drive interviews ongoing; reduced walk-in slots."),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "available", to: "limited-capacity", note: "Campus drive in progress", daysAgo: 2 },
          ]),
        },
        {
          name: "Placement Enquiry",
          shortDescription: "General queries on upcoming campus drives, mock interviews, and training schedules.",
          detailedDescription: "Clarify recruitment drive criteria, schedules, and pre-placement talk timings.",
          category: "academic",
          requiredDocuments: ["College ID Card"],
          documentRequirements: [makeDoc("College ID Card", "Student ID card.", false, false)],
          eligibility: "All registered students.",
          instructions: ["Check the placement notice board before submitting an enquiry."],
          estimatedDuration: 8,
          location: "CRPC Helpdesk",
          operatingHours: "Mon–Fri, 09:30–17:00",
          contactInfo: "demo-placement@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
      ],
    },
    {
      demoKey: "demo_dept_library",
      name: "Library",
      description:
        "Provides library membership activation, book issue/return assistance, and digital resource access.",
      location: { x: 64, y: 70 },
      services: [
        {
          name: "Library Membership",
          shortDescription: "Activate or renew central library smart-card membership and digital portal access.",
          detailedDescription: "Enable borrowing privileges and remote e-journal access for students.",
          category: "general",
          requiredDocuments: ["College ID Card"],
          documentRequirements: [makeDoc("College ID Card", "Valid student ID card.", true, true)],
          eligibility: "All newly admitted and continuing students.",
          instructions: ["Upload your College ID Card to activate your library account."],
          estimatedDuration: 8,
          location: "Central Library, Circulation Desk",
          operatingHours: "Mon–Sat, 09:00–18:00",
          contactInfo: "demo-library@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Book Issue Assistance",
          shortDescription: "Assistance locating reference textbooks, reserving titles, and resolving borrow limits.",
          detailedDescription: "Help with textbook reservations and academic reading-room access.",
          category: "general",
          requiredDocuments: ["College ID Card"],
          documentRequirements: [makeDoc("College ID Card", "Student ID card.", true, false)],
          eligibility: "Active library members.",
          instructions: ["Mention the book title and author in your request."],
          estimatedDuration: 6,
          location: "Central Library, Counter 1",
          operatingHours: "Mon–Sat, 09:00–18:00",
          contactInfo: "demo-library@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Book Return Enquiry",
          shortDescription: "Resolve overdue fine queries, lost book replacement, and no-dues clearance.",
          detailedDescription: "Clear library dues and confirm returned book status on your account.",
          category: "general",
          requiredDocuments: ["College ID Card"],
          documentRequirements: [makeDoc("College ID Card", "Student ID card.", true, false)],
          eligibility: "Active library members.",
          instructions: ["Include the book accession number if inquiring about a return entry."],
          estimatedDuration: 8,
          location: "Central Library, Return Counter",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-library@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("closed", "Physical return desk closed for inventory stock-taking."),
          schedule: defaultSchedule,
          availabilityHistory: makeHistory([
            { from: "available", to: "closed", note: "Annual stock verification", daysAgo: 6 },
            { from: "closed", to: "available", note: "Reopened after audit", daysAgo: 5 },
            { from: "available", to: "closed", note: "Shelf reorganization", daysAgo: 1 },
          ]),
        },
      ],
    },
    {
      demoKey: "demo_dept_welfare",
      name: "Student Welfare",
      description:
        "Handles student grievances, wellness support, club permissions, and general campus assistance.",
      location: { x: 82, y: 66 },
      services: [
        {
          name: "General Student Grievance",
          shortDescription: "Submit confidential campus facility, academic environment, or student welfare grievances.",
          detailedDescription: "Structured grievance intake and follow-up with the Dean of Student Welfare office.",
          category: "student-welfare",
          requiredDocuments: ["College ID Card"],
          documentRequirements: [makeDoc("College ID Card", "Student ID card.", false, true)],
          eligibility: "All KIET students.",
          instructions: ["Describe the concern clearly with dates and location details."],
          estimatedDuration: 15,
          location: "Student Activity Centre, Room 102",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-welfare@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: true,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Student Support Request",
          shortDescription: "Request assistance for student club approvals, ID card re-issue guidance, or welfare aid.",
          detailedDescription: "General student support and event/club facilitation.",
          category: "student-welfare",
          requiredDocuments: ["College ID Card"],
          documentRequirements: [makeDoc("College ID Card", "Student ID card.", true, true)],
          eligibility: "All enrolled students.",
          instructions: ["Provide event or support request details clearly."],
          estimatedDuration: 10,
          location: "Student Activity Centre, Desk 2",
          operatingHours: "Mon–Fri, 09:30–16:30",
          contactInfo: "demo-welfare@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("available"),
          schedule: defaultSchedule,
          availabilityHistory: [],
        },
        {
          name: "Campus Assistance",
          shortDescription: "General campus navigation, lost-and-found enquiries, and newcomer orientation help.",
          detailedDescription: "First-stop guidance for general campus queries that do not belong to a specific office.",
          category: "general",
          requiredDocuments: [],
          documentRequirements: [],
          eligibility: "Students and campus visitors.",
          instructions: ["Submit your query or ask the AI Campus Assistant for routing help."],
          estimatedDuration: 5,
          location: "Main Reception Desk",
          operatingHours: "",
          contactInfo: "demo-help@campusflow.local",
          isActive: true,
          supportsDigitalRequest: true,
          supportCategory: "other",
          supportsAppointment: false,
          availability: makeAvail("not-updated"),
          schedule: { timezone: "Asia/Kolkata", workingDays: [], openTime: "", closeTime: "", breakStart: "", breakEnd: "" },
          availabilityHistory: [],
        },
      ],
    },
  ];
};

/**
 * Returns counts of currently seeded demo records (strictly isDemo: true).
 */
export const getDemoEnvironmentStatus = async () => {
  const [users, departments, queues, supportRequests, tickets, auditLogs] = await Promise.all([
    User.countDocuments({ isDemo: true }),
    Department.countDocuments({ isDemo: true }),
    Queue.countDocuments({ isDemo: true }),
    SupportRequest.countDocuments({ isDemo: true }),
    Ticket.countDocuments({ isDemo: true }),
    AuditLog.countDocuments({ isDemo: true }),
  ]);

  const deptDocs = await Department.find({ isDemo: true }).select("services");
  const services = deptDocs.reduce((sum, d) => sum + (d.services?.length || 0), 0);

  return {
    seeded: departments > 0 && users > 0,
    counts: {
      users,
      departments,
      services,
      queues,
      supportRequests,
      tickets,
      auditLogs,
    },
  };
};

/**
 * Safely deletes ONLY demo-owned records (isDemo: true) and synthetic demo PDFs.
 * Never modifies or deletes non-demo production records.
 */
export const resetDemoData = async () => {
  const [tickets, requests, queues, departments, users, auditLogs] = await Promise.all([
    Ticket.deleteMany({ isDemo: true }),
    SupportRequest.deleteMany({ isDemo: true }),
    Queue.deleteMany({ isDemo: true }),
    Department.deleteMany({ isDemo: true }),
    User.deleteMany({ isDemo: true }),
    AuditLog.deleteMany({ isDemo: true }),
  ]);

  const filesRemoved = cleanupSyntheticDemoPdfs();

  return {
    deleted: {
      tickets: tickets.deletedCount,
      supportRequests: requests.deletedCount,
      queues: queues.deletedCount,
      departments: departments.deletedCount,
      users: users.deletedCount,
      auditLogs: auditLogs.deletedCount,
      syntheticFiles: filesRemoved,
    },
  };
};

/**
 * Idempotent, repeatable demo seeder.
 * Safe to run multiple times without creating duplicate demo records or touching real data.
 */
export const seedDemoData = async () => {
  const creds = getDemoCredentialsConfig();
  const pdfSizes = ensureSyntheticDemoPdfs();

  // 1. Upsert Demo Users (Admin, Students, Staff)
  const upsertDemoUser = async (spec) => {
    const existing = await User.findOne({ demoKey: spec.demoKey, isDemo: true });
    if (existing) return existing;
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(spec.password, salt);
    return User.create({
      _id: new mongoose.Types.ObjectId(spec.fixedId),
      fullName: spec.fullName,
      email: spec.email,
      password: hashedPassword,
      role: spec.role,
      isDemo: true,
      demoKey: spec.demoKey,
    });
  };

  const adminUser = await upsertDemoUser(creds.admin);
  const studentUser = await upsertDemoUser(creds.student);
  const studentUser2 = await upsertDemoUser(creds.student2);
  const staffAccounts = await upsertDemoUser(creds.staffAccounts);
  const staffExam = await upsertDemoUser(creds.staffExam);
  const staffAcademic = await upsertDemoUser(creds.staffAcademic);

  // 2. Upsert 6 Demo Departments & 19 Services (avoid colliding with any real department name)
  const deptSpecs = buildDemoDepartmentsSpec(adminUser._id);
  const deptMap = {};
  const queueMap = {};

  for (const spec of deptSpecs) {
    let dept = await Department.findOne({ demoKey: spec.demoKey, isDemo: true });
    if (!dept) {
      const realCollision = await Department.findOne({
        name: spec.name,
        isDemo: { $ne: true },
      });
      const safeName = realCollision ? `${spec.name} (Demo)` : spec.name;
      dept = await Department.create({
        name: safeName,
        description: spec.description,
        isActive: true,
        createdBy: adminUser._id,
        location: spec.location,
        services: spec.services,
        isDemo: true,
        demoKey: spec.demoKey,
      });
    }
    deptMap[spec.demoKey] = dept;

    let queue = await Queue.findOne({ department: dept._id });
    if (!queue) {
      queue = await Queue.create({
        department: dept._id,
        isOpen: true,
        averageServiceTime: 6,
        isDemo: true,
        demoKey: `demo_queue_${spec.demoKey}`,
      });
    }
    queueMap[spec.demoKey] = queue;
  }

  // Assign demo staff to their demo departments
  const staffAssignments = [
    { user: staffAccounts, dept: deptMap.demo_dept_accounts },
    { user: staffExam, dept: deptMap.demo_dept_exam },
    { user: staffAcademic, dept: deptMap.demo_dept_academic },
  ];
  for (const { user, dept } of staffAssignments) {
    if (!user.department || user.department.toString() !== dept._id.toString()) {
      user.department = dept._id;
      await user.save();
    }
    await Department.findByIdAndUpdate(dept._id, { $addToSet: { staff: user._id } });
  }

  const findService = (deptKey, serviceName) => {
    const d = deptMap[deptKey];
    const svc = d?.services?.find((s) => s.name === serviceName);
    return { dept: d, svc };
  };

  // 3. Upsert 5 Showcase Interconnected Student Requests (CF-2026-900001..900005)
  const upsertDemoRequest = async (demoKey, payload) => {
    const existing = await SupportRequest.findOne({ demoKey, isDemo: true });
    if (existing) return existing;
    return SupportRequest.create({ ...payload, isDemo: true, demoKey });
  };

  const feeSvc = findService("demo_dept_accounts", "Fee Receipt Request");
  const bonafideSvc = findService("demo_dept_academic", "Bonafide Certificate");
  const marksheetSvc = findService("demo_dept_exam", "Marksheet Correction");
  const docVerifySvc = findService("demo_dept_academic", "Document Verification");
  const librarySvc = findService("demo_dept_library", "Book Return Enquiry");

  // Example 1: Fee Receipt Request — In Progress, staff response, 1 verified document
  await upsertDemoRequest("demo_req_showcase_1", {
    referenceId: "CF-2026-900001",
    student: studentUser._id,
    department: feeSvc.dept._id,
    serviceId: feeSvc.svc._id,
    serviceName: feeSvc.svc.name,
    category: "documents",
    subject: "Semester Tuition Fee Receipt for Education Loan",
    description:
      "I have completed my semester tuition fee payment via NEFT and need an official stamped fee receipt for bank loan submission.",
    status: "in-progress",
    staffResponse:
      "We have verified your payment proof against the accounts ledger. Your stamped receipt is being prepared and will be ready shortly.",
    resolvedBy: staffAccounts._id,
    respondedAt: daysAgo(1, 14),
    lastActivityAt: daysAgo(1, 14),
    createdAt: daysAgo(2, 10),
    responses: [
      {
        staff: staffAccounts._id,
        staffName: staffAccounts.fullName,
        message:
          "We have verified your payment proof against the accounts ledger. Your stamped receipt is being prepared and will be ready shortly.",
        statusAtResponse: "in-progress",
        createdAt: daysAgo(1, 14),
      },
    ],
    activityHistory: [
      {
        type: "created",
        actor: studentUser._id,
        actorName: studentUser.fullName,
        actorRole: "student",
        fromStatus: null,
        toStatus: "open",
        message: `Submitted to ${feeSvc.dept.name}`,
        createdAt: daysAgo(2, 10),
      },
      {
        type: "status_changed",
        actor: staffAccounts._id,
        actorName: staffAccounts.fullName,
        actorRole: "staff",
        fromStatus: "open",
        toStatus: "in-progress",
        message: "Status changed from open to in-progress",
        createdAt: daysAgo(1, 14),
      },
      {
        type: "response_added",
        actor: staffAccounts._id,
        actorName: staffAccounts.fullName,
        actorRole: "staff",
        fromStatus: "open",
        toStatus: "in-progress",
        message:
          "We have verified your payment proof against the accounts ledger. Your stamped receipt is being prepared and will be ready shortly.",
        createdAt: daysAgo(1, 14),
      },
    ],
    submittedDocuments: [
      {
        requirementId: feeSvc.svc.documentRequirements?.[1]?._id?.toString() || "",
        documentName: "Fee Payment Proof",
        mandatory: true,
        requiresVerification: true,
        storageKey: "demo-fee-receipt.pdf",
        originalName: "fee-receipt-semester.pdf",
        mimeType: "application/pdf",
        sizeBytes: pdfSizes["demo-fee-receipt.pdf"],
        status: "verified",
        verifiedBy: staffAccounts._id,
        verifiedByName: staffAccounts.fullName,
        verifiedAt: daysAgo(1, 13),
        verificationHistory: [
          {
            status: "verified",
            reason: "Ledger transaction confirmed.",
            actor: staffAccounts._id,
            actorName: staffAccounts.fullName,
            createdAt: daysAgo(1, 13),
          },
        ],
        uploadedAt: daysAgo(2, 10),
      },
    ],
  });

  // Example 2: Bonafide Certificate — Visit Required + Pending & Rejected documents
  await upsertDemoRequest("demo_req_showcase_2", {
    referenceId: "CF-2026-900002",
    student: studentUser._id,
    department: bonafideSvc.dept._id,
    serviceId: bonafideSvc.svc._id,
    serviceName: bonafideSvc.svc.name,
    category: "documents",
    subject: "Bonafide Certificate for Summer Internship Application",
    description:
      "Requesting an official bonafide certificate confirming MCA enrolment for my summer internship verification.",
    status: "visit-required",
    staffResponse:
      "Please re-upload a clearer copy of your purpose letter and visit Counter 3 with your original College ID Card during working hours.",
    resolvedBy: staffAcademic._id,
    respondedAt: daysAgo(1, 11),
    lastActivityAt: daysAgo(1, 11),
    createdAt: daysAgo(3, 10),
    responses: [
      {
        staff: staffAcademic._id,
        staffName: staffAcademic.fullName,
        message:
          "Please re-upload a clearer copy of your purpose letter and visit Counter 3 with your original College ID Card during working hours.",
        statusAtResponse: "visit-required",
        createdAt: daysAgo(1, 11),
      },
    ],
    activityHistory: [
      {
        type: "created",
        actor: studentUser._id,
        actorName: studentUser.fullName,
        actorRole: "student",
        fromStatus: null,
        toStatus: "open",
        message: `Submitted to ${bonafideSvc.dept.name}`,
        createdAt: daysAgo(3, 10),
      },
      {
        type: "status_changed",
        actor: staffAcademic._id,
        actorName: staffAcademic.fullName,
        actorRole: "staff",
        fromStatus: "open",
        toStatus: "visit-required",
        message: "Status changed from open to visit-required",
        createdAt: daysAgo(1, 11),
      },
    ],
    submittedDocuments: [
      {
        requirementId: bonafideSvc.svc.documentRequirements?.[0]?._id?.toString() || "",
        documentName: "College ID Card",
        mandatory: true,
        requiresVerification: true,
        storageKey: "demo-student-id.pdf",
        originalName: "kiet-student-id.pdf",
        mimeType: "application/pdf",
        sizeBytes: pdfSizes["demo-student-id.pdf"],
        status: "pending",
        uploadedAt: daysAgo(3, 10),
      },
      {
        requirementId: bonafideSvc.svc.documentRequirements?.[1]?._id?.toString() || "",
        documentName: "Purpose Supporting Letter",
        mandatory: true,
        requiresVerification: true,
        storageKey: "demo-blurry-scan.pdf",
        originalName: "internship-purpose-letter.pdf",
        mimeType: "application/pdf",
        sizeBytes: pdfSizes["demo-blurry-scan.pdf"],
        status: "rejected",
        rejectionReason: "Scan is blurred and missing the organization letterhead. Please upload a clear PDF.",
        verifiedBy: staffAcademic._id,
        verifiedByName: staffAcademic.fullName,
        verifiedAt: daysAgo(1, 11),
        verificationHistory: [
          {
            status: "rejected",
            reason: "Scan is blurred and missing the organization letterhead. Please upload a clear PDF.",
            actor: staffAcademic._id,
            actorName: staffAcademic.fullName,
            createdAt: daysAgo(1, 11),
          },
        ],
        uploadedAt: daysAgo(3, 10),
      },
    ],
  });

  // Example 3: Marksheet Correction — Open, required documents missing (not uploaded)
  await upsertDemoRequest("demo_req_showcase_3", {
    referenceId: "CF-2026-900003",
    student: studentUser._id,
    department: marksheetSvc.dept._id,
    serviceId: marksheetSvc.svc._id,
    serviceName: marksheetSvc.svc.name,
    category: "documents",
    subject: "Marksheet Subject Code Discrepancy in Semester 1",
    description:
      "My printed marksheet shows an incorrect elective subject code compared to my ERP grade card. Please advise on correction steps.",
    status: "open",
    lastActivityAt: daysAgo(0, 10),
    createdAt: daysAgo(0, 10),
    responses: [],
    submittedDocuments: [],
    activityHistory: [
      {
        type: "created",
        actor: studentUser._id,
        actorName: studentUser.fullName,
        actorRole: "student",
        fromStatus: null,
        toStatus: "open",
        message: `Submitted to ${marksheetSvc.dept.name}`,
        createdAt: daysAgo(0, 10),
      },
    ],
  });

  // Example 4: Document Verification — Resolved with Transfer History (Exam -> Academic Admin)
  await upsertDemoRequest("demo_req_showcase_4", {
    referenceId: "CF-2026-900004",
    student: studentUser._id,
    department: docVerifySvc.dept._id,
    serviceId: docVerifySvc.svc._id,
    serviceName: docVerifySvc.svc.name,
    category: "documents",
    subject: "Migration Certificate Verification for University Record",
    description:
      "Submitted migration certificate for academic record verification; initially filed under Examination Department.",
    status: "resolved",
    staffResponse: "Your migration certificate has been verified and updated in the academic record.",
    resolvedBy: staffAcademic._id,
    respondedAt: daysAgo(4, 15),
    lastActivityAt: daysAgo(4, 15),
    createdAt: daysAgo(6, 11),
    responses: [
      {
        staff: staffAcademic._id,
        staffName: staffAcademic.fullName,
        message: "Your migration certificate has been verified and updated in the academic record.",
        statusAtResponse: "resolved",
        createdAt: daysAgo(4, 15),
      },
    ],
    transferHistory: [
      {
        fromDepartment: deptMap.demo_dept_exam._id,
        fromDepartmentName: deptMap.demo_dept_exam.name,
        toDepartment: docVerifySvc.dept._id,
        toDepartmentName: docVerifySvc.dept.name,
        fromServiceId: null,
        fromServiceName: "",
        toServiceId: docVerifySvc.svc._id,
        toServiceName: docVerifySvc.svc.name,
        reason: "Migration certificate verification is handled by Academic Administration.",
        transferredBy: staffExam._id,
        transferredByName: staffExam.fullName,
        transferredByRole: "staff",
        createdAt: daysAgo(5, 12),
      },
    ],
    activityHistory: [
      {
        type: "created",
        actor: studentUser._id,
        actorName: studentUser.fullName,
        actorRole: "student",
        fromStatus: null,
        toStatus: "open",
        message: `Submitted to ${deptMap.demo_dept_exam.name}`,
        createdAt: daysAgo(6, 11),
      },
      {
        type: "transferred",
        actor: staffExam._id,
        actorName: staffExam.fullName,
        actorRole: "staff",
        fromStatus: "open",
        toStatus: "open",
        fromDepartmentName: deptMap.demo_dept_exam.name,
        toDepartmentName: docVerifySvc.dept.name,
        fromServiceName: null,
        toServiceName: docVerifySvc.svc.name,
        transferReason: "Migration certificate verification is handled by Academic Administration.",
        message: `Transferred from ${deptMap.demo_dept_exam.name} to ${docVerifySvc.dept.name} (${docVerifySvc.svc.name}).`,
        createdAt: daysAgo(5, 12),
      },
      {
        type: "status_changed",
        actor: staffAcademic._id,
        actorName: staffAcademic.fullName,
        actorRole: "staff",
        fromStatus: "open",
        toStatus: "resolved",
        message: "Status changed from open to resolved",
        createdAt: daysAgo(4, 15),
      },
    ],
  });

  // Example 5: Library Assistance — Closed
  await upsertDemoRequest("demo_req_showcase_5", {
    referenceId: "CF-2026-900005",
    student: studentUser._id,
    department: librarySvc.dept._id,
    serviceId: librarySvc.svc._id,
    serviceName: librarySvc.svc.name,
    category: "other",
    subject: "Library Book Return Clearance Confirmation",
    description: "Returned Data Structures reference textbook last week; requesting confirmation on my library dues.",
    status: "closed",
    staffResponse: "Book return confirmed in circulation register. Zero dues pending on your account.",
    resolvedBy: adminUser._id,
    respondedAt: daysAgo(8, 16),
    lastActivityAt: daysAgo(7, 11),
    createdAt: daysAgo(9, 10),
    responses: [
      {
        staff: adminUser._id,
        staffName: "Library Desk",
        message: "Book return confirmed in circulation register. Zero dues pending on your account.",
        statusAtResponse: "resolved",
        createdAt: daysAgo(8, 16),
      },
    ],
    activityHistory: [
      {
        type: "created",
        actor: studentUser._id,
        actorName: studentUser.fullName,
        actorRole: "student",
        fromStatus: null,
        toStatus: "open",
        message: `Submitted to ${librarySvc.dept.name}`,
        createdAt: daysAgo(9, 10),
      },
      {
        type: "status_changed",
        actor: adminUser._id,
        actorName: "Library Desk",
        actorRole: "staff",
        fromStatus: "open",
        toStatus: "resolved",
        message: "Status changed from open to resolved",
        createdAt: daysAgo(8, 16),
      },
      {
        type: "status_changed",
        actor: adminUser._id,
        actorName: "Library Desk",
        actorRole: "staff",
        fromStatus: "resolved",
        toStatus: "closed",
        message: "Status changed from resolved to closed",
        createdAt: daysAgo(7, 11),
      },
    ],
  });

  // 4. Seed 65 Historical Demo Support Requests across 35 active days (unlocks High-Confidence Forecasts & Intelligence)
  const histTemplates = [
    { deptKey: "demo_dept_accounts", svcName: "Fee Receipt Request", cat: "documents", staff: staffAccounts, subj: "Tuition fee receipt copy request" },
    { deptKey: "demo_dept_accounts", svcName: "Fee Payment Assistance", cat: "erp", staff: staffAccounts, subj: "ERP fee payment transaction sync" },
    { deptKey: "demo_dept_exam", svcName: "Examination Form Assistance", cat: "term-registration", staff: staffExam, subj: "Semester exam form subject verification" },
    { deptKey: "demo_dept_exam", svcName: "Marksheet Correction", cat: "documents", staff: staffExam, subj: "Grade card print correction query" },
    { deptKey: "demo_dept_academic", svcName: "Bonafide Certificate", cat: "documents", staff: staffAcademic, subj: "Bonafide certificate request" },
    { deptKey: "demo_dept_academic", svcName: "Document Verification", cat: "documents", staff: staffAcademic, subj: "Academic document verification" },
    { deptKey: "demo_dept_placement", svcName: "Internship Documentation", cat: "documents", staff: adminUser, subj: "Internship NOC letter request" },
    { deptKey: "demo_dept_library", svcName: "Library Membership", cat: "other", staff: adminUser, subj: "Library card activation query" },
    { deptKey: "demo_dept_welfare", svcName: "Student Support Request", cat: "other", staff: adminUser, subj: "Campus student support enquiry" },
  ];

  const statusesPool = ["resolved", "closed", "resolved", "closed", "in-progress", "open", "visit-required"];

  for (let i = 0; i < 65; i += 1) {
    const demoKey = `demo_req_hist_${String(i + 1).padStart(3, "0")}`;
    const existing = await SupportRequest.findOne({ demoKey, isDemo: true });
    if (existing) continue;

    const tpl = histTemplates[i % histTemplates.length];
    const { dept, svc } = findService(tpl.deptKey, tpl.svcName);
    // Distribute across 35 active days (slightly higher volume in recent 10 days for trend signal)
    const dayOffset = i < 20 ? (i % 10) : 10 + ((i - 20) % 25);
    const createdAt = daysAgo(dayOffset, 10 + (i % 6));
    const status = dayOffset <= 4 ? statusesPool[i % statusesPool.length] : i % 7 === 0 ? "in-progress" : i % 2 === 0 ? "resolved" : "closed";
    const resolutionHours = 6 + (i % 40);
    const respondedAt = ["resolved", "closed", "in-progress", "visit-required"].includes(status)
      ? new Date(Math.min(Date.now(), createdAt.getTime() + resolutionHours * MS_PER_HOUR))
      : null;

    const includeTransfer = i % 13 === 0 && tpl.deptKey === "demo_dept_exam";
    const transferHistory = includeTransfer
      ? [
          {
            fromDepartment: deptMap.demo_dept_accounts._id,
            fromDepartmentName: deptMap.demo_dept_accounts.name,
            toDepartment: dept._id,
            toDepartmentName: dept.name,
            reason: "Routed to Examination Department for academic record verification.",
            transferredBy: staffAccounts._id,
            transferredByName: staffAccounts.fullName,
            transferredByRole: "staff",
            createdAt: new Date(createdAt.getTime() + 2 * MS_PER_HOUR),
          },
        ]
      : [];

    await SupportRequest.create({
      demoKey,
      isDemo: true,
      referenceId: `CF-2026-900${String(101 + i)}`,
      student: i % 3 === 0 ? studentUser._id : studentUser2._id,
      department: dept._id,
      serviceId: svc._id,
      serviceName: svc.name,
      category: tpl.cat,
      subject: `${tpl.subj} #${i + 1}`,
      description: `Service request #${i + 1} submitted for ${svc.name} under ${dept.name}.`,
      status,
      staffResponse: respondedAt ? "Processed and updated by department staff." : "",
      resolvedBy: respondedAt ? tpl.staff._id : null,
      respondedAt,
      lastActivityAt: respondedAt || createdAt,
      createdAt,
      transferHistory,
      responses: respondedAt
        ? [
            {
              staff: tpl.staff._id,
              staffName: tpl.staff.fullName,
              message: "Processed and updated by department staff.",
              statusAtResponse: status,
              createdAt: respondedAt,
            },
          ]
        : [],
      activityHistory: [
        {
          type: "created",
          actor: i % 3 === 0 ? studentUser._id : studentUser2._id,
          actorName: i % 3 === 0 ? studentUser.fullName : studentUser2.fullName,
          actorRole: "student",
          fromStatus: null,
          toStatus: "open",
          message: `Submitted to ${dept.name}`,
          createdAt,
        },
      ],
    });
  }

  // 5. Seed Live & Historical Demo Queue Tickets
  const upsertDemoTicket = async (demoKey, payload) => {
    const existing = await Ticket.findOne({ demoKey, isDemo: true });
    if (existing) return existing;
    return Ticket.create({ ...payload, isDemo: true, demoKey });
  };

  // Live Tickets in Accounts and Finance (including Demo Student's active waiting ticket)
  const accountsQueue = queueMap.demo_dept_accounts;
  const examQueue = queueMap.demo_dept_exam;
  const academicQueue = queueMap.demo_dept_academic;

  const liveServing = await upsertDemoTicket("demo_ticket_live_1", {
    ticketNumber: "D001",
    queue: accountsQueue._id,
    user: studentUser2._id,
    serviceName: "Fee Payment Assistance",
    serviceDuration: 8,
    priority: 0,
    source: "app",
    status: "serving",
    servedBy: staffAccounts._id,
    calledAt: new Date(Date.now() - 4 * 60000),
    createdAt: new Date(Date.now() - 14 * 60000),
  });
  await Queue.findByIdAndUpdate(accountsQueue._id, { currentTicket: liveServing._id });

  await upsertDemoTicket("demo_ticket_live_2", {
    ticketNumber: "D002",
    queue: accountsQueue._id,
    user: null,
    isGuest: true,
    guestToken: "demo-guest-token-001",
    serviceName: "Fee Receipt Request",
    serviceDuration: 6,
    priority: 0,
    source: "qr",
    status: "waiting",
    createdAt: new Date(Date.now() - 10 * 60000),
  });

  // Active Waiting Ticket for Demo Student (Aarav Verma)
  await upsertDemoTicket("demo_ticket_live_student", {
    ticketNumber: "D003",
    queue: accountsQueue._id,
    user: studentUser._id,
    serviceName: "Fee Receipt Request",
    serviceDuration: 6,
    priority: 0,
    source: "app",
    status: "waiting",
    createdAt: new Date(Date.now() - 6 * 60000),
  });

  // Hold / Step-Away ticket in Examination Dept
  await upsertDemoTicket("demo_ticket_live_hold", {
    ticketNumber: "D004",
    queue: examQueue._id,
    user: null,
    isGuest: true,
    guestToken: "demo-guest-token-002",
    serviceName: "Examination Form Assistance",
    serviceDuration: 8,
    priority: 0,
    source: "qr",
    status: "hold",
    holdAt: new Date(Date.now() - 3 * 60000),
    createdAt: new Date(Date.now() - 12 * 60000),
  });

  // Historical Tickets across 28 days & peak hours (10 AM - 4 PM)
  const histQueues = [
    { q: accountsQueue, staff: staffAccounts, svc: "Fee Receipt Request" },
    { q: examQueue, staff: staffExam, svc: "Examination Form Assistance" },
    { q: academicQueue, staff: staffAcademic, svc: "Bonafide Certificate" },
  ];
  const peakHourPattern = [10, 11, 11, 12, 12, 14, 15];

  for (let i = 0; i < 42; i += 1) {
    const demoKey = `demo_ticket_hist_${String(i + 1).padStart(3, "0")}`;
    const hq = histQueues[i % histQueues.length];
    const dayOff = 1 + (i % 26);
    const hr = peakHourPattern[i % peakHourPattern.length];
    const createdAt = daysAgo(dayOff, hr);
    const waitMin = 5 + (i % 14);
    const calledAt = new Date(createdAt.getTime() + waitMin * 60000);
    const servedAt = new Date(calledAt.getTime() + 6 * 60000);
    const isNoShow = i % 9 === 0;

    await upsertDemoTicket(demoKey, {
      ticketNumber: `H${String(101 + i)}`,
      queue: hq.q._id,
      user: i % 2 === 0 ? studentUser2._id : null,
      isGuest: i % 2 !== 0,
      serviceName: hq.svc,
      serviceDuration: 6,
      priority: i % 6 === 0 ? 1 : 0,
      source: i % 2 === 0 ? "app" : "qr",
      status: isNoShow ? "no-show" : "completed",
      servedBy: hq.staff._id,
      calledAt,
      servedAt: isNoShow ? null : servedAt,
      noShowAt: isNoShow ? new Date(calledAt.getTime() + 5 * 60000) : null,
      createdAt,
    });
  }

  const status = await getDemoEnvironmentStatus();
  return {
    message: "Demo environment seeded successfully (idempotent).",
    ...status,
  };
};

export const reseedDemoData = async () => {
  const resetResult = await resetDemoData();
  const seedResult = await seedDemoData();
  return {
    message: "Demo environment reset and reseeded cleanly.",
    reset: resetResult.deleted,
    counts: seedResult.counts,
  };
};
