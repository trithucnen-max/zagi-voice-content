'use strict';
const { spawn } = require('node:child_process');

function runAgyPrompt(prompt, timeoutMs = 60_000) {
  return new Promise((resolve, reject) => {
    const child = spawn('agy', [`-p=${prompt}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGTERM'); } catch {}
      reject(new Error('agy timeout'));
    }, timeoutMs);
    if (timer.unref) timer.unref();
    child.stdout.on('data', d => { stdout += d.toString(); });
    child.stderr.on('data', d => { stderr += d.toString(); });
    child.on('error', err => { clearTimeout(timer); reject(err); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code === 0 && stdout.trim()) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `agy exited ${code}`));
    });
  });
}

module.exports = { runAgyPrompt };
