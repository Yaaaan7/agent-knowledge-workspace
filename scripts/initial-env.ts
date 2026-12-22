import fs from "fs";
import path from "path";

// Get current directory path
const ROOT = process.cwd();

/**
 * Copy .env.example to .env if .env doesn't exist
 */
function copyEnvFile() {
  const envPath = path.join(ROOT, ".env");
  const envExamplePath = path.join(ROOT, ".env.example");

  if (!fs.existsSync(envPath)) {
    try {
      console.warn(".env file not found. Copying from .env.example...");
      fs.copyFileSync(envExamplePath, envPath);
      console.log(".env file has been created.");
      console.warn(
        "Important: You may need to edit the .env file to set your API keys.",
      );
    } catch (error) {
      console.error("Error occurred while creating .env file.");
      console.error(error);
      return false;
    }
  } else {
    console.info(".env file already exists. Skipping...");
  }

  return true;
}

// Execute copy operation
/**
 * Next.js only reads env files from the app directory (apps/web), so link
 * apps/web/.env to the root .env; fall back to a copy where symlinks are
 * unavailable (e.g. Windows without developer mode).
 */
function linkWebEnv() {
  const webDir = path.join(ROOT, "apps", "web");
  const webEnvPath = path.join(webDir, ".env");
  if (!fs.existsSync(webDir) || fs.existsSync(webEnvPath)) return true;
  try {
    fs.symlinkSync(path.join("..", "..", ".env"), webEnvPath);
    console.log("apps/web/.env → ../../.env symlink created.");
  } catch {
    try {
      fs.copyFileSync(path.join(ROOT, ".env"), webEnvPath);
      console.log("apps/web/.env copied from root .env (symlink unavailable).");
    } catch (error) {
      console.error("Could not create apps/web/.env:", error);
      return false;
    }
  }
  return true;
}

const result = copyEnvFile() && linkWebEnv();
process.exit(result ? 0 : 1);
