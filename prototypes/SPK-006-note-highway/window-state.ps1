# Sets a browser window's state on request and reports it every 200 ms. Reads commands from stdin.
param([Parameter(Mandatory)][string]$Profile)
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct LastInput { public uint Size, Time; }
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr w, int how);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr w);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr w);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LastInput info);
}
"@
$ids = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like "*$Profile*" } | ForEach-Object ProcessId
$window = (Get-Process -Id $ids -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1).MainWindowHandle
# [Console]::In reads synchronously even when asked not to
$commands = [IO.StreamReader]::new([Console]::OpenStandardInput())
$pending = $commands.ReadLineAsync()
while ($true) {
  if ($pending.IsCompleted) {
    $command = $pending.Result
    if ($null -eq $command) { break }
    # 6 minimizes, 9 restores, 4 shows without focus
    if ($command -eq 'minimize') { [void][Win]::ShowWindow($window, 6) }
    if ($command -eq 'show') { [void][Win]::ShowWindow($window, 4) }
    if ($command -eq 'focus') {
      [void][Win]::ShowWindow($window, 9)
      # Windows only lets a program take focus right after input, so a harmless key (F24) is sent first
      [Win]::keybd_event(0x87, 0, 0, [UIntPtr]::Zero); [Win]::keybd_event(0x87, 0, 2, [UIntPtr]::Zero)
      [void][Win]::SetForegroundWindow($window)
    }
    $pending = $commands.ReadLineAsync()
  }
  $info = New-Object Win+LastInput; $info.Size = 8; [void][Win]::GetLastInputInfo([ref]$info)
  $idle = [Environment]::TickCount - [int]$info.Time
  "{0} {1} {2} {3}" -f [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(), [int][Win]::IsIconic($window), [int]([Win]::GetForegroundWindow() -eq $window), $idle
  [Console]::Out.Flush()
  Start-Sleep -Milliseconds 200
}
