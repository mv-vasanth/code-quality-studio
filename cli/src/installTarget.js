/**
 * Which folder "Install in project" writes into.
 *
 * It used to be only the server's own working directory, which meant choosing
 * a project was "stop the server, cd, start it again". A page may now name a
 * folder — with limits, because a localhost server that writes to any path it
 * is told to is a bad thing to leave running:
 *
 *   - it must already exist and be a directory (we never create a project);
 *   - it must be inside the user's home folder, after resolving symlinks, so
 *     a traversal or a planted link cannot reach / or /usr;
 *   - a handful of credential folders are refused outright;
 *   - and --allow-write is still required, as before.
 *
 * None of this defends against the user typing their own path — that is the
 * point of the feature. It defends against a path arriving from somewhere
 * other than the user.
 */
import { existsSync, realpathSync, statSync, readdirSync } from "fs";
import { resolve, sep, dirname, join } from "path";
import { homedir } from "os";

/** Folders nothing should ever be written into, relative to home. */
const FORBIDDEN = [".ssh", ".gnupg", ".aws", ".config/gcloud", "Library/Keychains", ".cqz"];

const inside = (parent, child) => child === parent || child.startsWith(parent + sep);

/**
 * @param dir       the requested folder, or null/"" for the server's own cwd
 * @param serverCwd where `cqz serve` was started
 * @returns the absolute, real path to write into
 */
export function resolveInstallDir(dir, serverCwd) {
  if (dir === undefined || dir === null || String(dir).trim() === "") return serverCwd;

  const requested = String(dir).trim();
  if (requested.includes("\0")) throw new Error("That is not a valid folder.");
  const expanded = requested.startsWith("~") ? resolve(homedir(), requested.slice(1).replace(/^[/\\]/, "")) : resolve(serverCwd, requested);

  if (!existsSync(expanded)) throw new Error(`No such folder: ${expanded}`);
  if (!statSync(expanded).isDirectory()) throw new Error(`Not a folder: ${expanded}`);

  // realpath after the existence check, so symlinked project folders still work
  // but cannot be used to step outside home.
  const real = realpathSync(expanded);
  const home = realpathSync(homedir());
  if (!inside(home, real)) throw new Error("Choose a folder inside your home directory.");
  for (const f of FORBIDDEN) {
    const forbidden = resolve(home, f);
    if (inside(forbidden, real)) throw new Error("That folder holds credentials or cqz's own data — pick a project folder.");
  }
  return real;
}

/**
 * Subfolders of a directory, for a click-through picker in the browser.
 *
 * A web page cannot get a real filesystem path out of a native folder
 * picker — the File System Access API hands back an opaque handle, not a
 * path Node can write to — so instead the *server* lists directories and the
 * page lets the user click through them. Reuses `resolveInstallDir`'s rules,
 * so nothing offered here could then be rejected at install time.
 */
export function listSubfolders(dir, serverCwd) {
  const real = resolveInstallDir(dir, serverCwd);
  const home = realpathSync(homedir());
  const entries = readdirSync(real, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "node_modules")
    .map((d) => ({ name: d.name, path: join(real, d.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { dir: real, parent: real === home ? null : dirname(real), home, entries };
}
