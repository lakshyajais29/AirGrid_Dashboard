import { NextRequest, NextResponse } from "next/server";
import { writeFile, readFile, unlink } from "fs/promises";
import { exec } from "child_process";
import { join } from "path";
import { tmpdir } from "os";
import { promisify } from "util";

const execAsync = promisify(exec);

const TMP_CSV     = join(tmpdir(), "flight_upload.csv");
const GEOJSON_OUT = join(process.cwd(), "public", "flight_data.geojson");
const SUMMARY_OUT = join(process.cwd(), "public", "flight_summary.json");
const SCRIPT_PATH = join(process.cwd(), "scripts", "parse_flight.py");

// Try both python3 and python (Windows compatibility)
async function getPythonCmd(): Promise<string> {
  for (const cmd of ["python3", "python"]) {
    try {
      await execAsync(`${cmd} --version`);
      return cmd;
    } catch {
      // try next
    }
  }
  throw new Error("Python not found. Install Python 3 and ensure it is on PATH.");
}

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (!file.name.endsWith(".csv")) {
    return NextResponse.json({ error: "File must be a .csv" }, { status: 400 });
  }

  // Write uploaded CSV to temp location
  const bytes  = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  await writeFile(TMP_CSV, buffer);

  // Run Python parser
  let pythonCmd: string;
  try {
    pythonCmd = await getPythonCmd();
  } catch (err) {
    await unlink(TMP_CSV).catch(() => {});
    return NextResponse.json(
      { error: "Python not available", details: String(err) },
      { status: 500 }
    );
  }

  const cmd = `"${pythonCmd}" "${SCRIPT_PATH}" "${TMP_CSV}" "${GEOJSON_OUT}" "${SUMMARY_OUT}"`;

  let stdout = "";
  let stderr = "";
  try {
    const result = await execAsync(cmd, { timeout: 60_000 });
    stdout = result.stdout;
    stderr = result.stderr;
  } catch (err: unknown) {
    await unlink(TMP_CSV).catch(() => {});
    const execErr = err as { stderr?: string; stdout?: string; message?: string };
    return NextResponse.json(
      {
        error:   "Parse failed",
        details: execErr.stderr ?? execErr.message ?? String(err),
        stdout:  execErr.stdout ?? "",
      },
      { status: 500 }
    );
  }

  await unlink(TMP_CSV).catch(() => {});

  // Read the generated GeoJSON
  let geojson: unknown;
  try {
    const raw = await readFile(GEOJSON_OUT, "utf-8");
    geojson   = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Parser ran but no GeoJSON output found", stderr },
      { status: 500 }
    );
  }

  // Parse the summary line from stdout (last line with valid JSON)
  let parseSummary: Record<string, unknown> = {};
  try {
    const lines = stdout.trim().split("\n").filter(Boolean);
    for (const line of lines.reverse()) {
      try {
        parseSummary = JSON.parse(line) as Record<string, unknown>;
        break;
      } catch {
        // not JSON, keep looking
      }
    }
  } catch {
    // ignore
  }

  return NextResponse.json({ geojson, summary: parseSummary });
}
