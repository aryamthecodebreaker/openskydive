import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { promisify } from 'node:util';
import type { DesktopAction, MouseButton } from '@openskydive/shared';
import { clampNormalized } from '@openskydive/shared';

const execFileAsync = promisify(execFile);

export interface ScreenBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
}

export interface CursorPoint {
  x: number;
  y: number;
}

interface PendingWinCommand {
  resolve: (value: string) => void;
  reject: (err: Error) => void;
}

const WIN_BRIDGE_SCRIPT = `
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

public static class SkydiveNative {
    [StructLayout(LayoutKind.Sequential)]
    public struct POINT {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct INPUT {
        public uint type;
        public InputUnion U;
    }

    [StructLayout(LayoutKind.Explicit)]
    public struct InputUnion {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct MOUSEINPUT {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public UIntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct KEYBDINPUT {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public UIntPtr dwExtraInfo;
    }

    [DllImport("user32.dll")]
    public static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    public static extern bool GetCursorPos(out POINT lpPoint);

    [DllImport("user32.dll")]
    public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);

    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, uint dx, uint dy, int dwData, UIntPtr dwExtraInfo);

    [DllImport("user32.dll", SetLastError = true)]
    public static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr hWnd, System.Text.StringBuilder text, int count);

    public static string GetActiveWindowTitle() {
        IntPtr hwnd = GetForegroundWindow();
        if (hwnd == IntPtr.Zero) return "";
        var sb = new System.Text.StringBuilder(256);
        GetWindowText(hwnd, sb, sb.Capacity);
        return sb.ToString();
    }

    public const uint INPUT_KEYBOARD = 1;
    public const uint KEYEVENTF_KEYUP = 0x0002;
    public const uint KEYEVENTF_UNICODE = 0x0004;

    public const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    public const uint MOUSEEVENTF_LEFTUP = 0x0004;
    public const uint MOUSEEVENTF_RIGHTDOWN = 0x0008;
    public const uint MOUSEEVENTF_RIGHTUP = 0x0010;
    public const uint MOUSEEVENTF_MIDDLEDOWN = 0x0020;
    public const uint MOUSEEVENTF_MIDDLEUP = 0x0040;
    public const uint MOUSEEVENTF_WHEEL = 0x0800;

    public static void InitDpi() {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch {}
    }

    public static string GetPos() {
        POINT p;
        GetCursorPos(out p);
        bool esc = (GetAsyncKeyState(0x1B) & 0x8000) != 0;
        return p.X + "," + p.Y + "," + (esc ? "1" : "0");
    }

    public static void Click(int x, int y, string button, bool dbl) {
        SetCursorPos(x, y);
        uint down = MOUSEEVENTF_LEFTDOWN;
        uint up = MOUSEEVENTF_LEFTUP;
        if (button == "right") { down = MOUSEEVENTF_RIGHTDOWN; up = MOUSEEVENTF_RIGHTUP; }
        else if (button == "middle") { down = MOUSEEVENTF_MIDDLEDOWN; up = MOUSEEVENTF_MIDDLEUP; }
        mouse_event(down, 0, 0, 0, UIntPtr.Zero);
        Thread.Sleep(18);
        mouse_event(up, 0, 0, 0, UIntPtr.Zero);
        if (dbl) {
            Thread.Sleep(45);
            mouse_event(down, 0, 0, 0, UIntPtr.Zero);
            Thread.Sleep(18);
            mouse_event(up, 0, 0, 0, UIntPtr.Zero);
        }
    }

    public static void Drag(int x1, int y1, int x2, int y2) {
        SetCursorPos(x1, y1);
        Thread.Sleep(25);
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, UIntPtr.Zero);
        int steps = 14;
        for (int i = 1; i <= steps; i++) {
            int nx = x1 + ((x2 - x1) * i) / steps;
            int ny = y1 + ((y2 - y1) * i) / steps;
            SetCursorPos(nx, ny);
            Thread.Sleep(12);
        }
        mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero);
    }

    public static void Scroll(int x, int y, int deltaY) {
        SetCursorPos(x, y);
        mouse_event(MOUSEEVENTF_WHEEL, 0, 0, deltaY, UIntPtr.Zero);
    }

    public static void TypeUnicode(string text, bool submit) {
        if (string.IsNullOrEmpty(text) && !submit) return;
        var list = new List<INPUT>();
        foreach (char ch in text) {
            if (ch == '\\r') continue;
            if (ch == '\\n') {
                list.Add(MakeVk(0x0D, false));
                list.Add(MakeVk(0x0D, true));
                continue;
            }
            list.Add(new INPUT {
                type = INPUT_KEYBOARD,
                U = new InputUnion { ki = new KEYBDINPUT { wVk = 0, wScan = ch, dwFlags = KEYEVENTF_UNICODE } }
            });
            list.Add(new INPUT {
                type = INPUT_KEYBOARD,
                U = new InputUnion { ki = new KEYBDINPUT { wVk = 0, wScan = ch, dwFlags = KEYEVENTF_UNICODE | KEYEVENTF_KEYUP } }
            });
        }
        if (submit) {
            list.Add(MakeVk(0x0D, false));
            list.Add(MakeVk(0x0D, true));
        }
        if (list.Count > 0) {
            SendInput((uint)list.Count, list.ToArray(), Marshal.SizeOf(typeof(INPUT)));
        }
    }

    private static INPUT MakeVk(ushort vk, bool keyUp) {
        return new INPUT {
            type = INPUT_KEYBOARD,
            U = new InputUnion { ki = new KEYBDINPUT { wVk = vk, wScan = 0, dwFlags = keyUp ? KEYEVENTF_KEYUP : 0 } }
        };
    }
}
"@ -ReferencedAssemblies System.Windows.Forms

[SkydiveNative]::InitDpi()
[Console]::Out.WriteLine("READY")
[Console]::Out.Flush()

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    try {
        $cmd = $line | ConvertFrom-Json
        switch ($cmd.op) {
            "pos" {
                [Console]::Out.WriteLine("OK:" + [SkydiveNative]::GetPos())
            }
            "win" {
                [Console]::Out.WriteLine("OK:" + [SkydiveNative]::GetActiveWindowTitle())
            }
            "move" {
                [SkydiveNative]::SetCursorPos([int]$cmd.x, [int]$cmd.y) | Out-Null
                [Console]::Out.WriteLine("OK:moved")
            }
            "click" {
                [SkydiveNative]::Click([int]$cmd.x, [int]$cmd.y, [string]$cmd.button, [bool]$cmd.double)
                [Console]::Out.WriteLine("OK:clicked")
            }
            "drag" {
                [SkydiveNative]::Drag([int]$cmd.fromX, [int]$cmd.fromY, [int]$cmd.toX, [int]$cmd.toY)
                [Console]::Out.WriteLine("OK:dragged")
            }
            "scroll" {
                [SkydiveNative]::Scroll([int]$cmd.x, [int]$cmd.y, [int]$cmd.deltaY)
                [Console]::Out.WriteLine("OK:scrolled")
            }
            "type" {
                [SkydiveNative]::TypeUnicode([string]$cmd.text, [bool]$cmd.submit)
                [Console]::Out.WriteLine("OK:typed")
            }
            "hotkey" {
                [System.Windows.Forms.SendKeys]::SendWait([string]$cmd.seq)
                [Console]::Out.WriteLine("OK:hotkey")
            }
            default {
                [Console]::Out.WriteLine("ERR:unknown_op")
            }
        }
    } catch {
        [Console]::Out.WriteLine("ERR:" + $_.Exception.Message)
    }
    [Console]::Out.Flush()
}
`;

function toWindowsSendKeys(keys: string[]): string {
  const mods: string[] = [];
  const mainKeys: string[] = [];

  for (const raw of keys) {
    const k = raw.trim().toLowerCase();
    if (k === 'ctrl' || k === 'control' || k === 'cmd' || k === 'command' || k === 'meta') {
      mods.push('^');
    } else if (k === 'alt' || k === 'option') {
      mods.push('%');
    } else if (k === 'shift') {
      mods.push('+');
    } else if (k === 'enter' || k === 'return') {
      mainKeys.push('{ENTER}');
    } else if (k === 'tab') {
      mainKeys.push('{TAB}');
    } else if (k === 'esc' || k === 'escape') {
      mainKeys.push('{ESC}');
    } else if (k === 'backspace') {
      mainKeys.push('{BACKSPACE}');
    } else if (k === 'delete' || k === 'del') {
      mainKeys.push('{DELETE}');
    } else if (k === 'space') {
      mainKeys.push(' ');
    } else if (k === 'up') {
      mainKeys.push('{UP}');
    } else if (k === 'down') {
      mainKeys.push('{DOWN}');
    } else if (k === 'left') {
      mainKeys.push('{LEFT}');
    } else if (k === 'right') {
      mainKeys.push('{RIGHT}');
    } else if (/^f([1-9]|1[0-2])$/.test(k)) {
      mainKeys.push(`{${k.toUpperCase()}}`);
    } else {
      mainKeys.push(k);
    }
  }

  return `${mods.join('')}${mainKeys.join('')}`;
}

function toMacAppleScriptHotkey(keys: string[]): string {
  const mods: string[] = [];
  let mainKey = '';
  let keyCode: number | null = null;

  for (const raw of keys) {
    const k = raw.trim().toLowerCase();
    if (k === 'cmd' || k === 'command' || k === 'meta') mods.push('command down');
    else if (k === 'ctrl' || k === 'control') mods.push('control down');
    else if (k === 'alt' || k === 'option') mods.push('option down');
    else if (k === 'shift') mods.push('shift down');
    else if (k === 'enter' || k === 'return') keyCode = 36;
    else if (k === 'tab') keyCode = 48;
    else if (k === 'space') keyCode = 49;
    else if (k === 'backspace' || k === 'delete') keyCode = 51;
    else if (k === 'esc' || k === 'escape') keyCode = 53;
    else if (k === 'left') keyCode = 123;
    else if (k === 'right') keyCode = 124;
    else if (k === 'down') keyCode = 125;
    else if (k === 'up') keyCode = 126;
    else mainKey = k.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  const usingClause = mods.length > 0 ? ` using {${mods.join(', ')}}` : '';
  if (keyCode !== null) {
    return `tell application "System Events" to key code ${keyCode}${usingClause}`;
  }
  return `tell application "System Events" to keystroke "${mainKey}"${usingClause}`;
}

export class InputController {
  private winProc: ChildProcessWithoutNullStreams | null = null;
  private winReady: Promise<void> | null = null;
  private winQueue: PendingWinCommand[] = [];
  private winStdoutBuf = '';
  private lastAiTarget: CursorPoint | null = null;

  constructor() {
    if (process.platform === 'win32') {
      this.startWindowsWorker();
    }
  }

  private startWindowsWorker(): void {
    const encoded = Buffer.from(WIN_BRIDGE_SCRIPT, 'utf16le').toString('base64');
    const proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.winProc = proc;

    let readyResolve: (() => void) | null = null;
    let readyReject: ((err: Error) => void) | null = null;
    this.winReady = new Promise<void>((res, rej) => {
      readyResolve = res;
      readyReject = rej;
    });

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk: string) => {
      this.winStdoutBuf += chunk;
      let idx = this.winStdoutBuf.indexOf('\n');
      while (idx !== -1) {
        const line = this.winStdoutBuf.slice(0, idx).trim();
        this.winStdoutBuf = this.winStdoutBuf.slice(idx + 1);
        if (line === 'READY') {
          readyResolve?.();
          readyResolve = null;
        } else if (line) {
          const pending = this.winQueue.shift();
          if (pending) {
            if (line.startsWith('ERR:')) {
              pending.reject(new Error(line.slice(4)));
            } else {
              pending.resolve(line.startsWith('OK:') ? line.slice(3) : line);
            }
          }
        }
        idx = this.winStdoutBuf.indexOf('\n');
      }
    });

    proc.on('exit', () => {
      readyReject?.(new Error('Windows input bridge exited unexpectedly'));
      while (this.winQueue.length > 0) {
        this.winQueue.shift()?.reject(new Error('Windows input bridge closed'));
      }
      this.winProc = null;
    });
  }

  private async sendWin(payload: Record<string, unknown>): Promise<string> {
    if (!this.winProc || !this.winReady) {
      this.startWindowsWorker();
    }
    await this.winReady;
    return new Promise<string>((resolve, reject) => {
      this.winQueue.push({ resolve, reject });
      this.winProc?.stdin.write(`${JSON.stringify(payload)}\n`);
    });
  }

  public getLastAiTarget(): CursorPoint | null {
    return this.lastAiTarget;
  }

  public clearAiTarget(): void {
    this.lastAiTarget = null;
  }

  public toPhysicalPoint(normX: number, normY: number, bounds: ScreenBounds): CursorPoint {
    const nx = clampNormalized(normX);
    const ny = clampNormalized(normY);
    const scale = process.platform === 'win32' ? bounds.scaleFactor : 1;
    const x = Math.round((bounds.x + (nx / 1000) * bounds.width) * scale);
    const y = Math.round((bounds.y + (ny / 1000) * bounds.height) * scale);
    return { x, y };
  }

  public async getActiveWindowTitle(): Promise<string> {
    try {
      if (process.platform === 'win32') {
        return (await this.sendWin({ op: 'win' })).trim();
      }
      if (process.platform === 'darwin') {
        const { stdout } = await execFileAsync('osascript', [
          '-e',
          'tell application "System Events" to get name of first application process whose frontmost is true',
        ]);
        return stdout.trim();
      }
      const { stdout } = await execFileAsync('xdotool', ['getactivewindow', 'getwindowname']);
      return stdout.trim();
    } catch {
      return '';
    }
  }

  public async pollCursorAndEscape(): Promise<{ cursor: CursorPoint; escapeDown: boolean }> {
    if (process.platform === 'win32') {
      const raw = await this.sendWin({ op: 'pos' });
      const [xs, ys, esc] = raw.split(',');
      return {
        cursor: { x: Number(xs) || 0, y: Number(ys) || 0 },
        escapeDown: esc === '1',
      };
    }

    if (process.platform === 'darwin') {
      const script = `
        ObjC.import('CoreGraphics');
        const evt = $.CGEventCreate(null);
        const loc = $.CGEventGetLocation(evt);
        console.log(Math.round(loc.x) + ',' + Math.round(loc.y) + ',0');
      `;
      const { stdout } = await execFileAsync('osascript', ['-l', 'JavaScript', '-e', script]);
      const [xs, ys] = stdout.trim().split(',');
      return { cursor: { x: Number(xs) || 0, y: Number(ys) || 0 }, escapeDown: false };
    }

    try {
      const { stdout } = await execFileAsync('xdotool', ['getmouselocation', '--shell']);
      const xMatch = /X=(\d+)/.exec(stdout);
      const yMatch = /Y=(\d+)/.exec(stdout);
      return {
        cursor: { x: Number(xMatch?.[1] ?? 0), y: Number(yMatch?.[1] ?? 0) },
        escapeDown: false,
      };
    } catch {
      return { cursor: { x: 0, y: 0 }, escapeDown: false };
    }
  }

  public async executeAction(
    action: DesktopAction,
    bounds: ScreenBounds,
    shouldAbort: () => boolean
  ): Promise<void> {
    if (shouldAbort()) return;

    if (action.type === 'wait') {
      const ms = Math.max(50, Math.min(5000, action.ms || 400));
      await new Promise((r) => setTimeout(r, ms));
      return;
    }

    if (action.type === 'annotate' || action.type === 'done') {
      return;
    }

    if (process.platform === 'win32') {
      await this.executeWindows(action, bounds, shouldAbort);
      return;
    }

    if (process.platform === 'darwin') {
      await this.executeMacOS(action, bounds);
      return;
    }

    await this.executeLinux(action, bounds);
  }

  private async smoothGlideWin(target: CursorPoint, shouldAbort: () => boolean): Promise<void> {
    const { cursor: start } = await this.pollCursorAndEscape();
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      if (shouldAbort()) return;
      const t = i / steps;
      const ease = 1 - Math.pow(1 - t, 3);
      const nx = Math.round(start.x + (target.x - start.x) * ease);
      const ny = Math.round(start.y + (target.y - start.y) * ease);
      this.lastAiTarget = { x: nx, y: ny };
      await this.sendWin({ op: 'move', x: nx, y: ny });
      await new Promise((r) => setTimeout(r, 12));
    }
  }

  private async executeWindows(
    action: DesktopAction,
    bounds: ScreenBounds,
    shouldAbort: () => boolean
  ): Promise<void> {
    switch (action.type) {
      case 'move': {
        const pt = this.toPhysicalPoint(action.x, action.y, bounds);
        await this.smoothGlideWin(pt, shouldAbort);
        break;
      }
      case 'click': {
        const pt = this.toPhysicalPoint(action.x, action.y, bounds);
        await this.smoothGlideWin(pt, shouldAbort);
        if (shouldAbort()) return;
        this.lastAiTarget = pt;
        await this.sendWin({
          op: 'click',
          x: pt.x,
          y: pt.y,
          button: (action.button ?? 'left') as MouseButton,
          double: Boolean(action.double),
        });
        break;
      }
      case 'drag': {
        const from = this.toPhysicalPoint(action.fromX, action.fromY, bounds);
        const to = this.toPhysicalPoint(action.toX, action.toY, bounds);
        this.lastAiTarget = to;
        await this.sendWin({
          op: 'drag',
          fromX: from.x,
          fromY: from.y,
          toX: to.x,
          toY: to.y,
        });
        break;
      }
      case 'scroll': {
        const pt = this.toPhysicalPoint(action.x, action.y, bounds);
        this.lastAiTarget = pt;
        await this.sendWin({
          op: 'scroll',
          x: pt.x,
          y: pt.y,
          deltaY: Math.round(action.deltaY || -240),
        });
        break;
      }
      case 'type': {
        await this.sendWin({
          op: 'type',
          text: action.text,
          submit: Boolean(action.submit),
        });
        break;
      }
      case 'hotkey': {
        await this.sendWin({
          op: 'hotkey',
          seq: toWindowsSendKeys(action.keys),
        });
        break;
      }
    }
  }

  private async executeMacOS(action: DesktopAction, bounds: ScreenBounds): Promise<void> {
    if (action.type === 'click' || action.type === 'move') {
      const pt = this.toPhysicalPoint(action.x, action.y, bounds);
      this.lastAiTarget = pt;
      const isClick = action.type === 'click';
      const right = isClick && action.button === 'right';
      const dbl = isClick && Boolean(action.double);
      const downType = right ? '$.kCGEventRightMouseDown' : '$.kCGEventLeftMouseDown';
      const upType = right ? '$.kCGEventRightMouseUp' : '$.kCGEventLeftMouseUp';
      const btn = right ? '$.kCGMouseButtonRight' : '$.kCGMouseButtonLeft';
      const script = `
        ObjC.import('CoreGraphics');
        const p = $.CGPointMake(${pt.x}, ${pt.y});
        $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent(null, $.kCGEventMouseMoved, p, ${btn}));
        ${
          isClick
            ? `
        const down = $.CGEventCreateMouseEvent(null, ${downType}, p, ${btn});
        const up = $.CGEventCreateMouseEvent(null, ${upType}, p, ${btn});
        $.CGEventPost($.kCGHIDEventTap, down);
        $.CGEventPost($.kCGHIDEventTap, up);
        ${
          dbl
            ? `$.CGEventSetIntegerValueField(down, $.kCGMouseEventClickState, 2);
               $.CGEventSetIntegerValueField(up, $.kCGMouseEventClickState, 2);
               $.CGEventPost($.kCGHIDEventTap, down);
               $.CGEventPost($.kCGHIDEventTap, up);`
            : ''
        }`
            : ''
        }
      `;
      await execFileAsync('osascript', ['-l', 'JavaScript', '-e', script]);
    } else if (action.type === 'drag') {
      const from = this.toPhysicalPoint(action.fromX, action.fromY, bounds);
      const to = this.toPhysicalPoint(action.toX, action.toY, bounds);
      this.lastAiTarget = to;
      const script = `
        ObjC.import('CoreGraphics');
        const p1 = $.CGPointMake(${from.x}, ${from.y});
        const p2 = $.CGPointMake(${to.x}, ${to.y});
        $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent(null, $.kCGEventLeftMouseDown, p1, $.kCGMouseButtonLeft));
        for (let i = 1; i <= 10; i++) {
          const nx = ${from.x} + ((${to.x} - ${from.x}) * i) / 10;
          const ny = ${from.y} + ((${to.y} - ${from.y}) * i) / 10;
          $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent(null, $.kCGEventLeftMouseDragged, $.CGPointMake(nx, ny), $.kCGMouseButtonLeft));
          delay(0.012);
        }
        $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent(null, $.kCGEventLeftMouseUp, p2, $.kCGMouseButtonLeft));
      `;
      await execFileAsync('osascript', ['-l', 'JavaScript', '-e', script]);
    } else if (action.type === 'type') {
      const escaped = action.text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      const script = `tell application "System Events" to keystroke "${escaped}"${
        action.submit ? '\ntell application "System Events" to key code 36' : ''
      }`;
      await execFileAsync('osascript', ['-e', script]);
    } else if (action.type === 'hotkey') {
      const script = toMacAppleScriptHotkey(action.keys);
      await execFileAsync('osascript', ['-e', script]);
    } else if (action.type === 'scroll') {
      const pt = this.toPhysicalPoint(action.x, action.y, bounds);
      this.lastAiTarget = pt;
      const units = Math.round((action.deltaY || -240) / 40);
      const script = `
        ObjC.import('CoreGraphics');
        const ev = $.CGEventCreateScrollWheelEvent(null, $.kCGScrollEventUnitLine, 1, ${units});
        $.CGEventPost($.kCGHIDEventTap, ev);
      `;
      await execFileAsync('osascript', ['-l', 'JavaScript', '-e', script]);
    }
  }

  private async executeLinux(action: DesktopAction, bounds: ScreenBounds): Promise<void> {
    if (action.type === 'move') {
      const pt = this.toPhysicalPoint(action.x, action.y, bounds);
      this.lastAiTarget = pt;
      await execFileAsync('xdotool', ['mousemove', String(pt.x), String(pt.y)]);
    } else if (action.type === 'click') {
      const pt = this.toPhysicalPoint(action.x, action.y, bounds);
      this.lastAiTarget = pt;
      const btn = action.button === 'right' ? '3' : action.button === 'middle' ? '2' : '1';
      const args = ['mousemove', String(pt.x), String(pt.y), 'click'];
      if (action.double) args.push('--repeat', '2');
      args.push(btn);
      await execFileAsync('xdotool', args);
    } else if (action.type === 'drag') {
      const from = this.toPhysicalPoint(action.fromX, action.fromY, bounds);
      const to = this.toPhysicalPoint(action.toX, action.toY, bounds);
      this.lastAiTarget = to;
      await execFileAsync('xdotool', [
        'mousemove',
        String(from.x),
        String(from.y),
        'mousedown',
        '1',
        'mousemove',
        '--sync',
        String(to.x),
        String(to.y),
        'mouseup',
        '1',
      ]);
    } else if (action.type === 'type') {
      await execFileAsync('xdotool', ['type', '--delay', '12', action.text]);
      if (action.submit) {
        await execFileAsync('xdotool', ['key', 'Return']);
      }
    } else if (action.type === 'hotkey') {
      await execFileAsync('xdotool', ['key', action.keys.join('+')]);
    } else if (action.type === 'scroll') {
      const pt = this.toPhysicalPoint(action.x, action.y, bounds);
      this.lastAiTarget = pt;
      const dir = action.deltaY > 0 ? '4' : '5';
      await execFileAsync('xdotool', ['mousemove', String(pt.x), String(pt.y), 'click', '--repeat', '3', dir]);
    }
  }

  public dispose(): void {
    try {
      this.winProc?.kill();
    } catch {
      // ignore
    }
    this.winProc = null;
  }
}
