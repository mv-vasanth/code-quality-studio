import { createInterface } from "readline";

/** Ask for a value without echoing it (for a PIN). */
export function promptSecret(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error("A PIN has to be typed in a terminal."));
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = rl._writeToOutput.bind(rl);
    let asked = false;
    rl._writeToOutput = (s) => { if (!asked) write(s); };   // print the question, mute what is typed
    rl.question(question, (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); });
    asked = true;
  });
}
