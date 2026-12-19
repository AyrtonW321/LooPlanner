import path from "node:path"
import { defineConfig, loadEnv, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { resolveAllowedUwPath } from "./src/lib/catalog/uwProxyPath"
import { verifyFirebaseIdToken } from "./api/_lib/firebaseJwt"

const EMULATOR_UW_FIXTURES: Record<string, unknown> = {
  "/Terms/current": { termCode: "1261", name: "Winter 2026 (Proxy Emulator)" },
  "/Terms": [
    { termCode: "1261", name: "Winter 2026 (Proxy Emulator)" },
    { termCode: "1259", name: "Fall 2025 (Proxy Emulator)" },
    { termCode: "1255", name: "Spring 2025 (Proxy Emulator)" },
  ],
  "/Subjects": [
    { code: "CS", description: "Computer Science" },
    { code: "MATH", description: "Mathematics" },
    { code: "AMATH", description: "Applied Mathematics" },
  ],
  "/Courses/1261": [
    {
      courseId: "004369",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "CS",
      catalogNumber: "136",
      title: "Elementary Algorithm Design and Data Abstraction",
      description: "Algorithm design, analysis, and abstract data types in C.",
      requirementsDescription: "Prereq: CS 135",
    },
    {
      courseId: "004370",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "CS",
      catalogNumber: "246",
      title: "Object-Oriented Software Development",
      description: "Object-oriented programming, modularity, and C++ design.",
      requirementsDescription: "Prereq: CS 136",
    },
    {
      courseId: "004371",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "CS",
      catalogNumber: "245",
      title: "Logic and Computation",
      description: "Propositional and predicate logic, soundness, completeness, and undecidability.",
      requirementsDescription: "Prereq: CS 136, MATH 135",
    },
    {
      courseId: "006900",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "MATH",
      catalogNumber: "239",
      title: "Introduction to Combinatorics",
      description: "Enumeration and graph theory for honours mathematics.",
      requirementsDescription: "Prereq: MATH 135",
    },
    {
      courseId: "001250",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "AMATH",
      catalogNumber: "250",
      title: "Introduction to Differential Equations",
      description: "Physical systems and ordinary differential equations.",
      requirementsDescription: "Prereq: MATH 138",
    },
  ],
  "/Courses/1259": [
    {
      courseId: "004370",
      courseOfferNumber: 1,
      termCode: "1259",
      subjectCode: "CS",
      catalogNumber: "246",
      title: "Object-Oriented Software Development",
      description: "Object-oriented programming, modularity, and C++ design.",
      requirementsDescription: "Prereq: CS 136",
    },
    {
      courseId: "004371",
      courseOfferNumber: 1,
      termCode: "1259",
      subjectCode: "CS",
      catalogNumber: "245",
      title: "Logic and Computation",
      description: "Propositional and predicate logic, soundness, completeness, and undecidability.",
      requirementsDescription: "Prereq: CS 136, MATH 135",
    },
    {
      courseId: "006900",
      courseOfferNumber: 1,
      termCode: "1259",
      subjectCode: "MATH",
      catalogNumber: "239",
      title: "Introduction to Combinatorics",
      description: "Enumeration and graph theory for honours mathematics.",
      requirementsDescription: "Prereq: MATH 135",
    },
    {
      courseId: "001250",
      courseOfferNumber: 1,
      termCode: "1259",
      subjectCode: "AMATH",
      catalogNumber: "250",
      title: "Introduction to Differential Equations",
      description: "Physical systems and ordinary differential equations.",
      requirementsDescription: "Prereq: MATH 138",
    },
  ],
  "/Courses/1255": [
    {
      courseId: "004369",
      courseOfferNumber: 1,
      termCode: "1255",
      subjectCode: "CS",
      catalogNumber: "136",
      title: "Elementary Algorithm Design and Data Abstraction",
      description: "Algorithm design, analysis, and abstract data types in C.",
      requirementsDescription: "Prereq: CS 135",
    },
    {
      courseId: "004370",
      courseOfferNumber: 1,
      termCode: "1255",
      subjectCode: "CS",
      catalogNumber: "246",
      title: "Object-Oriented Software Development",
      description: "Object-oriented programming, modularity, and C++ design.",
      requirementsDescription: "Prereq: CS 136",
    },
  ],
  "/Courses/1261/CS": [
    {
      courseId: "004369",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "CS",
      catalogNumber: "136",
      title: "Elementary Algorithm Design and Data Abstraction",
      description: "Algorithm design, analysis, and abstract data types in C.",
      requirementsDescription: "Prereq: CS 135",
    },
    {
      courseId: "004370",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "CS",
      catalogNumber: "246",
      title: "Object-Oriented Software Development",
      description: "Object-oriented programming, modularity, and C++ design.",
      requirementsDescription: "Prereq: CS 136",
    },
    {
      courseId: "004371",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "CS",
      catalogNumber: "245",
      title: "Logic and Computation",
      description: "Propositional and predicate logic, soundness, completeness, and undecidability.",
      requirementsDescription: "Prereq: CS 136, MATH 135",
    },
  ],
  "/Courses/1261/MATH": [
    {
      courseId: "006900",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "MATH",
      catalogNumber: "239",
      title: "Introduction to Combinatorics",
      description: "Enumeration and graph theory for honours mathematics.",
      requirementsDescription: "Prereq: MATH 135",
    },
  ],
  "/Courses/1261/AMATH": [
    {
      courseId: "001250",
      courseOfferNumber: 1,
      termCode: "1261",
      subjectCode: "AMATH",
      catalogNumber: "250",
      title: "Introduction to Differential Equations",
      description: "Physical systems and ordinary differential equations.",
      requirementsDescription: "Prereq: MATH 138",
    },
  ],
  "/ClassSchedules/1261/CS/136": [
    {
      courseId: "004369",
      courseOfferNumber: 1,
      termCode: "1261",
      classSection: "001",
      classNumber: 6012,
      courseComponent: "LEC",
      maxEnrollmentCapacity: 200,
      enrolledStudents: 185,
      scheduleData: [
        {
          classMeetingStartTime: "2026-01-06T13:00:00",
          classMeetingEndTime: "2026-01-06T14:20:00",
          classMeetingDayPatternCode: "TR",
          locationName: "MC 4045",
        },
      ],
      instructorData: [{ instructorFirstName: "B.", instructorLastName: "Lushman" }],
    },
  ],
}

/** Local dev & emulator middleware mirroring api/uw/[...path].ts for `vite` / `vite --mode emulator`. */
function localUwProxyPlugin(): Plugin {
  return {
    name: "local-uw-proxy",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, "")
      const isEmulator = server.config.mode === "emulator" || env.VITE_USE_EMULATOR === "true"

      server.middlewares.use("/api/uw", async (req, res, next) => {
        if (server.config.mode !== "emulator" && server.config.mode !== "development") return next()
        if (req.method !== "GET") {
          res.statusCode = 405
          res.setHeader("Allow", "GET")
          res.end(JSON.stringify({ error: "Method not allowed." }))
          return
        }

        const rawSubpath = req.url ?? ""
        const allowed = resolveAllowedUwPath(rawSubpath)
        if (!allowed) {
          res.statusCode = 400
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(JSON.stringify({ error: "Path not allowed." }))
          return
        }

        const authHeader = String(req.headers.authorization ?? "")
        const token = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() ?? ""
        const projectId = isEmulator
          ? "demo-uw-planner"
          : (env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || "").trim()
        const emulatorHost = isEmulator ? "127.0.0.1:9099" : undefined
        const verified = token
          ? await verifyFirebaseIdToken(token, projectId, emulatorHost, "development").catch(() => ({
              ok: false as const,
            }))
          : { ok: false as const }
        if (!verified.ok) {
          res.statusCode = 401
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(JSON.stringify({ error: "Sign in required." }))
          return
        }

        // Read key server-side from .env/process.env (prefer UWATERLOO_API_KEY; fall back to legacy VITE_ name in local dev).
        const apiKey = (env.UWATERLOO_API_KEY || env.VITE_UWATERLOO_API_KEY || "").trim()
        if (apiKey) {
          try {
            const upstream = await fetch(`https://openapi.data.uwaterloo.ca/v3${allowed.path}`, {
              headers: { "X-API-KEY": apiKey, Accept: "application/json" },
              signal: AbortSignal.timeout(10_000),
            })
            res.statusCode = upstream.status
            res.setHeader("Content-Type", upstream.headers.get("content-type") ?? "application/json; charset=utf-8")
            if (upstream.ok) res.setHeader("Cache-Control", allowed.cacheControl)
            res.end(await upstream.text())
          } catch {
            res.statusCode = 502
            res.setHeader("Content-Type", "application/json; charset=utf-8")
            res.end(JSON.stringify({ error: "Catalog service unavailable." }))
          }
          return
        }

        if (!isEmulator) {
          res.statusCode = 500
          res.setHeader("Content-Type", "application/json; charset=utf-8")
          res.end(JSON.stringify({ error: "UWATERLOO_API_KEY is not set in local .env." }))
          return
        }

        const payload = EMULATOR_UW_FIXTURES[allowed.path] ?? []
        res.statusCode = 200
        res.setHeader("Content-Type", "application/json; charset=utf-8")
        res.setHeader("Cache-Control", allowed.cacheControl)
        res.end(JSON.stringify(payload))
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localUwProxyPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    sourcemap: "hidden",
    rollupOptions: {
      output: {
        // Split large third-party libs into their own long-cached chunks so
        // the app code (which changes often) stays small.
        manualChunks: {
          firebase: [
            "firebase/app",
            "firebase/auth",
            "firebase/firestore",
            "firebase/storage",
          ],
          "react-vendor": ["react", "react-dom", "react-router-dom"],
        },
      },
    },
  },
})
